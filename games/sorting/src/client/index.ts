import type { BoardProps, GameClient, SeatIconProps } from "@asobiba/sdk";
import type { ComponentType } from "react";
import { SortingBoard, SortingSeatIcon } from "./Board";
import { SORTING_CSS } from "./css";
import { previewMatch } from "./preview";

export const sortingClient: GameClient<ComponentType<BoardProps>, ComponentType<SeatIconProps>> = { gameId: "sorting", stageHud: "board", stageResult: "board", Board: SortingBoard, SeatIcon: SortingSeatIcon, css: SORTING_CSS, previewMatch };
export { SORTING_CSS, SortingBoard, SortingSeatIcon };
