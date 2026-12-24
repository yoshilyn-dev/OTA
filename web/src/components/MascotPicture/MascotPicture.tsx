import type { MascotName } from '~/constants/mascots';
import { drawMascot, MASCOT_ROWS_UNDER, MASCOT_SIZE } from '~/utils/drawMascot';
import { fitToScreen } from '~/utils/fitToScreen';

const pictures = new Map<MascotName, string>();
const takePicture = (name: MascotName) => {
  const taken =
    pictures.get(name) ??
    drawMascot(name, {
      pose: 'idle',
      frame: 0,
      blink: false,
      look: 0,
    }).toDataURL();
  pictures.set(name, taken);
  return taken;
};

type Props = { name: MascotName; scale?: 1 | 2 };

export const MascotPicture = ({ name, scale = 2 }: Props) => {
  const pixel = fitToScreen(scale, devicePixelRatio);
  const size = MASCOT_SIZE * pixel;
  return (
    <span className='mascot' aria-hidden='true'>
      <img
        src={takePicture(name)}
        alt=''
        draggable={false}
        width={size}
        height={size}
        style={{ marginBottom: -MASCOT_ROWS_UNDER * pixel }}
      />
    </span>
  );
};
