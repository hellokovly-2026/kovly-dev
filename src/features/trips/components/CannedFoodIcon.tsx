import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

// Deux boîtes de conserve (rayon Épicerie) : lucide n'en propose pas. Dessin
// au trait sur une grille 24×24, comme les autres icônes de rayon, pour
// s'utiliser à leur place (mêmes props size / color / strokeWidth).
interface CannedFoodIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export default function CannedFoodIcon({ size = 24, color = 'currentColor', strokeWidth = 2 }: CannedFoodIconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Boîte du fond, en partie cachée par celle de devant */}
      <Ellipse cx="15.5" cy="5" rx="5.5" ry="1.8" />
      <Path d="M21 5v12a5.5 1.8 0 0 1-7 1.73" />
      <Path d="M10 5v4.27" />
      <Path d="M14.6 8.75a5.5 1.8 0 0 0 6.4-0.75" />
      {/* Boîte de devant : couvercle avec anneau, étiquette ronde */}
      <Ellipse cx="8.5" cy="11" rx="5.5" ry="1.8" />
      <Ellipse cx="7" cy="11" rx="1.6" ry="0.5" />
      <Path d="M3 11v8.2a5.5 1.8 0 0 0 11 0V11" />
      <Circle cx="8.5" cy="16.3" r="1.9" />
    </Svg>
  );
}
