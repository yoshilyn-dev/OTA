import { ICONS } from '~/constants/icons';

type Props = {
  name: keyof typeof ICONS;
  scale?: 1 | 2 | 3;
};

export const PixelIcon = ({ name, scale = 2 }: Props) => {
  const rows = ICONS[name];
  const width = rows[0]?.length ?? 0;
  const path = rows
    .flatMap((row, y) =>
      [...row].map((pixel, x) => (pixel === '#' ? `M${x} ${y}h1v1h-1z` : ''))
    )
    .join('');
  return (
    <svg
      viewBox={`0 0 ${width} ${rows.length}`}
      width={width * scale}
      height={rows.length * scale}
      fill='currentColor'
      shapeRendering='crispEdges'
      aria-hidden='true'
    >
      <path d={path} />
    </svg>
  );
};
