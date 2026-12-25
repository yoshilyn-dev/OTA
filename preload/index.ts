import { contextBridge, ipcRenderer } from 'electron';

import type { BoardSchema } from '~shared/board';
import type {
  OfficeBridge,
  OfficeEvent,
  TicketPayloadSchema,
} from '~shared/contract';

const bridge: OfficeBridge = {
  request: (name, payload) => ipcRenderer.invoke('request', name, payload),
  onEvent: (listener) => {
    const handle = (_: unknown, event: OfficeEvent) => listener(event);
    ipcRenderer.on('event', handle);
    return () => ipcRenderer.off('event', handle);
  },
  onBoard: (listener) => {
    const handle = (_: unknown, board: BoardSchema) => listener(board);
    ipcRenderer.on('board', handle);
    return () => ipcRenderer.off('board', handle);
  },
  onOpenTicket: (listener) => {
    const handle = (_: unknown, ticket: TicketPayloadSchema) =>
      listener(ticket);
    ipcRenderer.on('openTicket', handle);
    return () => ipcRenderer.off('openTicket', handle);
  },
};

contextBridge.exposeInMainWorld('office', bridge);
