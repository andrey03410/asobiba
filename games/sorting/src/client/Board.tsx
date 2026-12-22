import type { BoardProps, SeatIconProps } from "@asobiba/sdk";
import { Phone } from "./Phone";
import { Screen } from "./Screen";
import { StaticBoard } from "./StaticBoard";
import { LOOK } from "./looks";
import { parseVisual } from "./parts";

/** A spectator gets the shared screen, a seated player gets the phone. */
export function SortingBoard(props: BoardProps) {
  if (props.staticRender) return <StaticBoard {...props} />;
  return props.seat === null ? <Screen {...props} /> : <Phone {...props} />;
}
export function SortingSeatIcon({ config, seat, size = 24 }: SeatIconProps) {
  const look = LOOK[parseVisual(config.visual).look], tones = Object.values(look.tones);
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill={tones[seat % tones.length]} /><text x="12" y="16.500" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily="Arial, sans-serif" fill={look.onTone}>{seat + 1}</text></svg>;
}
