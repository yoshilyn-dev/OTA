import { Menu, Tray } from 'electron';

type Props = {
  icon: string;
  describe: () => string;
  onOpen: () => void;
  onQuit: () => void;
};

const LOOK_EVERY = 1000;

export const createTray = ({ icon, describe, onOpen, onQuit }: Props) => {
  let tray: Tray | undefined;
  let timer: NodeJS.Timeout | undefined;
  return {
    show: () => {
      if (tray) return;
      const shown = new Tray(icon);
      tray = shown;
      const refresh = () => shown.setToolTip(describe());
      refresh();
      timer = setInterval(refresh, LOOK_EVERY);
      shown.setContextMenu(
        Menu.buildFromTemplate([
          { label: 'Open Office of The Agents', click: onOpen },
          { label: 'Stop everything and quit', click: onQuit },
        ])
      );
      shown.on('click', onOpen);
    },
    hide: () => {
      clearInterval(timer);
      tray?.destroy();
      tray = undefined;
    },
  };
};
