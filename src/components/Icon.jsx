import {
  Maximize2,
  Minimize2,
  Scaling,
  RefreshCw,
  Scissors,
  Sparkles,
  Crop,
  RotateCw,
  FileImage,
  FileOutput,
  Image as ImageIcon,
  FileText,
  Code2,
  PenTool,
  Wand2,
  Eraser,
  UserSquare2,
  Layers,
  Share2,
  Stamp,
  Wrench,
} from 'lucide-react';

const ICON_MAP = {
  Maximize2,
  Minimize2,
  Scaling,
  RefreshCw,
  Scissors,
  Sparkles,
  Crop,
  RotateCw,
  FileImage,
  FileOutput,
  Image: ImageIcon,
  FileText,
  Code2,
  PenTool,
  Wand2,
  Eraser,
  UserSquare2,
  Layers,
  Share2,
  Stamp,
};

export function ToolIcon({ name, size = 20, strokeWidth = 2, className = '' }) {
  const Comp = ICON_MAP[name] || Wrench;
  return <Comp size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}
