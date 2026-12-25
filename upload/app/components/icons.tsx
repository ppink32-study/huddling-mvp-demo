// 화면에서 쓰는 작은 그림들. Remix Icon(https://remixicon.com)의 filled 모양입니다.
import {
  RiAddFill,
  RiAlertFill,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiBarChartBoxFill,
  RiCheckFill,
  RiCloseFill,
  RiDeleteBinFill,
  RiEmotionUnhappyFill,
  RiHeartPulseFill,
  RiHomeFill,
  RiPencilFill,
  RiPlayFill,
  RiRestaurantFill,
  RiSettings3Fill,
  RiStopFill,
  RiTimeFill,
  RiTimerFill,
  type RemixiconComponentType,
} from "@remixicon/react";

type Props = { className?: string };

const icon = (Shape: RemixiconComponentType) =>
  function Icon({ className = "size-5" }: Props) {
    return <Shape aria-hidden className={className} />;
  };

export const MealIcon = icon(RiRestaurantFill);
export const SymptomIcon = icon(RiHeartPulseFill);
export const MemoIcon = icon(RiPencilFill);
export const TimerIcon = icon(RiTimerFill);
export const ClockIcon = icon(RiTimeFill);
export const PlusIcon = icon(RiAddFill);
export const CloseIcon = icon(RiCloseFill);
export const TrashIcon = icon(RiDeleteBinFill);
export const CheckIcon = icon(RiCheckFill);
export const HomeIcon = icon(RiHomeFill);
export const ChartIcon = icon(RiBarChartBoxFill);
export const SettingsIcon = icon(RiSettings3Fill);
// 화살표는 filled가 삼각형 모양이라 얇은 꺾쇠를 씁니다.
export const BackIcon = icon(RiArrowLeftSLine);
export const ForwardIcon = icon(RiArrowRightSLine);
export const PlayIcon = icon(RiPlayFill);
export const StopIcon = icon(RiStopFill);
export const CautionIcon = icon(RiAlertFill);
export const DiscomfortIcon = icon(RiEmotionUnhappyFill);
