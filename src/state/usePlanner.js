/* =====================================================================
   usePlanner.js
   ---------------------------------------------------------------------
   The Room Planner's state engine. A single custom hook that holds:

     • currentRoomId        — which template the user picked
     • items                — array of placed furniture instances
     • selectedItemId       — which item is currently selected for editing
     • lastSavedAt          — ISO timestamp of last save (for UI feedback)

   Each item shape:
     {
       uid:       string,    // unique within the room
       productId: string,    // links to products.json
       position:  [x, y, z], // metres, in room-local coordinates
       rotation:  number,    // Y-axis rotation in radians
       colorId:   string,    // currently selected colour id
     }

   Persistence:
     The hook auto-saves on every meaningful state change to
     localStorage under HC_PLANNER_KEY. Calling save() also stamps
     lastSavedAt so the UI can show a confirmation.

   Backend roadmap:
     Replace the localStorage read/write in load() and save() with
     fetch() calls to your API. The shape on the wire matches the
     shape in state — no transformation needed.
   ===================================================================== */

import { useCallback, useEffect, useReducer, useRef } from 'react';
import { getRoomComposition } from '../data/roomCompositions';

const HC_PLANNER_KEY = 'hc.planner.v2';

// Generate a short, collision-resistant uid (good enough client-side).
function makeUid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
}

// Turn composition records → live planner items.
function toItems(furnitureItems) {
  if (!Array.isArray(furnitureItems)) return [];
  return furnitureItems.map((item) => ({
    uid: makeUid(),
    productId: item.productId,
    colorId: item.colorId,
    position: [...item.position],
    rotation: item.rotation?.[1] || 0,
  }));
}

function buildShowroomItems(roomId) {
  const composition = getRoomComposition(roomId);
  return toItems(composition?.furnitureItems);
}

// Keep a placed piece inside the room footprint (boundaries adapt to the
// room's real width/depth — templates and custom rooms alike).
function clampPos(pos, bounds) {
  if (!bounds) return pos;
  const m = 0.2;
  const x = Math.max(-(bounds.x - m), Math.min(bounds.x - m, pos[0]));
  const z = Math.max(-(bounds.z - m), Math.min(bounds.z - m, pos[2]));
  return [x, pos[1], z];
}

// Read whatever was last saved. Empty saved rooms are upgraded into
// their pre-designed showroom composition so the first scene never feels blank.
function readInitial() {
  if (typeof window === 'undefined') return INITIAL;
  try {
    const raw = localStorage.getItem(HC_PLANNER_KEY);
    if (!raw) return INITIAL;
    const parsed = JSON.parse(raw);
    // Defensive: only restore if the shape is recognisable.
    if (typeof parsed === 'object' && Array.isArray(parsed.items)) {
      const isCustom = parsed.customRoom && parsed.customRoom.id === parsed.currentRoomId;
      if (parsed.currentRoomId && parsed.items.length === 0) {
        return {
          ...INITIAL,
          ...parsed,
          // custom rooms stay empty; templates re-compose their showroom scene
          items: isCustom ? [] : buildShowroomItems(parsed.currentRoomId),
          selectedItemId: null,
        };
      }
      return { ...INITIAL, ...parsed };
    }
  } catch (e) {
    // Corrupted localStorage — wipe & start clean.
    console.warn('[planner] Could not parse saved state:', e);
  }
  return INITIAL;
}

const INITIAL = {
  currentRoomId: null,
  customRoom: null,
  items: [],
  selectedItemId: null,
  lastSavedAt: null,
};

/* ── Reducer ──────────────────────────────────────────────────── */
function reducer(state, action) {
  switch (action.type) {
    case 'SELECT_ROOM': {
      // Entering a template room loads a complete, pre-furnished scene.
      const initialItems = buildShowroomItems(action.roomId);
      return {
        ...state,
        currentRoomId: action.roomId,
        customRoom: null,
        items: initialItems,
        selectedItemId: null,
      };
    }

    case 'CREATE_CUSTOM_ROOM': {
      // A customer-defined room is an EMPTY shell — walls/floor/ceiling/
      // openings only. The customer places every piece of furniture manually.
      return {
        ...state,
        currentRoomId: action.room.id,
        customRoom: action.room,
        items: [],
        selectedItemId: null,
      };
    }

    case 'CLEAR_ROOM':
      return { ...state, currentRoomId: null, customRoom: null, items: [], selectedItemId: null };

    // ── Live room editing (custom rooms only) ───────────────────
    case 'ADD_OPENING': {
      if (!state.customRoom) return state;
      const cur = state.customRoom.openings || [];
      return { ...state, customRoom: { ...state.customRoom, openings: [...cur, action.opening] } };
    }
    case 'UPDATE_OPENING': {
      if (!state.customRoom) return state;
      const cur = state.customRoom.openings || [];
      return { ...state, customRoom: { ...state.customRoom, openings: cur.map((o) => (o.id === action.id ? { ...o, ...action.patch } : o)) } };
    }
    case 'REMOVE_OPENING': {
      if (!state.customRoom) return state;
      const cur = state.customRoom.openings || [];
      return { ...state, customRoom: { ...state.customRoom, openings: cur.filter((o) => o.id !== action.id) } };
    }
    case 'SET_ROOM_MATERIAL': {
      if (!state.customRoom) return state;
      return { ...state, customRoom: { ...state.customRoom, [action.key]: action.value } };
    }

    case 'ADD_ITEM': {
      const item = {
        uid: makeUid(),
        productId: action.productId,
        position: action.position || [0, 0, 0],
        rotation: 0,
        colorId: action.colorId,
      };
      return { ...state, items: [...state.items, item], selectedItemId: item.uid };
    }

    case 'DUPLICATE_ITEM': {
      const src = state.items.find((it) => it.uid === action.uid);
      if (!src) return state;
      const copy = {
        ...src,
        uid: makeUid(),
        position: [src.position[0] + 0.35, src.position[1], src.position[2] + 0.35],
      };
      return { ...state, items: [...state.items, copy], selectedItemId: copy.uid };
    }

    case 'REPLACE_ITEM': {
      const { uid, productId, colorId } = action;
      return {
        ...state,
        items: state.items.map((it) =>
          it.uid === uid ? { ...it, productId, colorId } : it
        ),
      };
    }

    case 'SELECT_ITEM':
      return { ...state, selectedItemId: action.uid };

    case 'MOVE_ITEM': {
      const { uid, dx, dz, bounds } = action;
      // Snap to 1 cm so repeated nudges land on clean, precise increments
      // instead of accumulating floating-point drift (tighter placement).
      const snap = (v) => Math.round(v * 100) / 100;
      return {
        ...state,
        items: state.items.map((it) =>
          it.uid === uid
            ? { ...it, position: clampPos([snap(it.position[0] + dx), it.position[1], snap(it.position[2] + dz)], bounds) }
            : it
        ),
      };
    }

    case 'SET_ITEM_POSITION': {
      const { uid, position, bounds } = action;
      return {
        ...state,
        items: state.items.map((it) => (it.uid === uid ? { ...it, position: clampPos(position, bounds) } : it)),
      };
    }

    case 'ROTATE_ITEM': {
      const { uid, delta } = action;
      return {
        ...state,
        items: state.items.map((it) =>
          it.uid === uid ? { ...it, rotation: it.rotation + delta } : it
        ),
      };
    }

    case 'SET_ITEM_COLOR': {
      const { uid, colorId } = action;
      return {
        ...state,
        items: state.items.map((it) => (it.uid === uid ? { ...it, colorId } : it)),
      };
    }

    case 'DELETE_ITEM': {
      const items = state.items.filter((it) => it.uid !== action.uid);
      return {
        ...state,
        items,
        selectedItemId: state.selectedItemId === action.uid ? null : state.selectedItemId,
      };
    }

    case 'STAMP_SAVED':
      return { ...state, lastSavedAt: action.iso };

    case 'RESET_ALL':
      return INITIAL;

    default:
      return state;
  }
}

/* ── Hook ─────────────────────────────────────────────────────── */
export function usePlanner() {
  const [state, dispatch] = useReducer(reducer, undefined, readInitial);

  // Auto-persist on every state change. We don't stamp lastSavedAt
  // here — that only happens on an explicit save() so the UI badge
  // is meaningful (otherwise it'd always read "just now").
  const skipFirstWrite = useRef(true);
  useEffect(() => {
    if (skipFirstWrite.current) { skipFirstWrite.current = false; return; }
    try {
      localStorage.setItem(HC_PLANNER_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('[planner] localStorage write failed:', e);
    }
  }, [state]);

  // ── Bound actions (stable identities) ────────────────────────
  const selectRoom = useCallback((roomId) => dispatch({ type: 'SELECT_ROOM', roomId }), []);
  const createCustomRoom = useCallback((room) => dispatch({ type: 'CREATE_CUSTOM_ROOM', room }), []);
  const clearRoom  = useCallback(() => dispatch({ type: 'CLEAR_ROOM' }), []);

  const addItem = useCallback((productId, colorId, position) =>
    dispatch({ type: 'ADD_ITEM', productId, colorId, position }), []);

  const replaceItem = useCallback((uid, productId, colorId) =>
    dispatch({ type: 'REPLACE_ITEM', uid, productId, colorId }), []);

  const selectItem = useCallback((uid) => dispatch({ type: 'SELECT_ITEM', uid }), []);

  const moveItem = useCallback((uid, dx, dz, bounds) =>
    dispatch({ type: 'MOVE_ITEM', uid, dx, dz, bounds }), []);

  const setItemPosition = useCallback((uid, position, bounds) =>
    dispatch({ type: 'SET_ITEM_POSITION', uid, position, bounds }), []);

  // unique id for new openings
  const newOpeningId = () => 'op_' + Math.random().toString(36).slice(2, 9);
  const addOpening = useCallback((opening) => dispatch({ type: 'ADD_OPENING', opening: { id: newOpeningId(), ...opening } }), []);
  const updateOpening = useCallback((id, patch) => dispatch({ type: 'UPDATE_OPENING', id, patch }), []);
  const removeOpening = useCallback((id) => dispatch({ type: 'REMOVE_OPENING', id }), []);
  const setRoomMaterial = useCallback((key, value) => dispatch({ type: 'SET_ROOM_MATERIAL', key, value }), []);

  const rotateItem = useCallback((uid, delta) =>
    dispatch({ type: 'ROTATE_ITEM', uid, delta }), []);

  const setItemColor = useCallback((uid, colorId) =>
    dispatch({ type: 'SET_ITEM_COLOR', uid, colorId }), []);

  const deleteItem = useCallback((uid) => dispatch({ type: 'DELETE_ITEM', uid }), []);
  const duplicateItem = useCallback((uid) => dispatch({ type: 'DUPLICATE_ITEM', uid }), []);

  const save = useCallback(() => {
    const iso = new Date().toISOString();
    dispatch({ type: 'STAMP_SAVED', iso });
    return iso;
  }, []);

  const resetAll = useCallback(() => dispatch({ type: 'RESET_ALL' }), []);

  return {
    state,
    actions: {
      selectRoom, createCustomRoom, clearRoom,
      addItem, replaceItem, selectItem,
      moveItem, setItemPosition, rotateItem, setItemColor, deleteItem, duplicateItem,
      addOpening, updateOpening, removeOpening, setRoomMaterial,
      save, resetAll,
    },
  };
}
