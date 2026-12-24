import { MascotPicture } from '~/components/MascotPicture/MascotPicture';
import { MASCOTS, type MascotName } from '~/constants/mascots';

const OUTFITS: Record<MascotName, string> = {
  claude: 'Plain',
  translator: 'Headset',
  manager: 'Tie and clipboard',
  builder: 'Hard hat',
  painter: 'Beret',
  reviewer: 'Glasses',
  tester: 'Goggles',
  guard: 'Cap and shield',
  writer: 'Scarf',
};
const NAMES = Object.keys(MASCOTS) as MascotName[];

type Props = { value: MascotName; onChange: (mascot: MascotName) => void };

export const MascotPicker = ({ value, onChange }: Props) => (
  <fieldset className='mascots' aria-label='Mascot'>
    {NAMES.map((name) => (
      <button
        key={name}
        type='button'
        aria-label={OUTFITS[name]}
        title={OUTFITS[name]}
        aria-pressed={name === value}
        onClick={() => onChange(name)}
      >
        <MascotPicture name={name} />
      </button>
    ))}
  </fieldset>
);
