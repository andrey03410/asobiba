import type { BoardProps, GameClient, SeatIconProps } from "@asobiba/sdk";
import type { ComponentType } from "react";
import { SortingBoard, SortingSeatIcon } from "./Board";
import { SORTING_CSS } from "./css";
import { previewMatch, previewTarget } from "./preview";

export const sortingClient: GameClient<ComponentType<BoardProps>, ComponentType<SeatIconProps>> = { gameId: "sorting", stageHud: "own", stageResult: "board", Board: SortingBoard, SeatIcon: SortingSeatIcon, css: SORTING_CSS, previewMatch, previewTarget };
export { SORTING_CSS, SortingBoard, SortingSeatIcon };
