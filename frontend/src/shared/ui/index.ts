/**
 * API publique du design system PanoraDent.
 *
 * Les styles vivent dans `./styles/*.css` (un fichier par famille de
 * composants) et sont chargés une fois pour toutes par `app/styles/index.css`.
 * Le catalogue vivant est la page `/design-system`.
 */
export { GoogleMark, Logo } from "./brand";
export type { LogoProps, LogoVariant } from "./brand";
export { Button, buttonVariants } from "./button";
export type { ButtonProps, ButtonVariant } from "./button";
export {
  BarChart,
  DataDetails,
  Gauge,
  KpiRing,
  LineChart,
  ProgressList,
  VizEmpty,
  exportCsv,
  formatNumber,
  lastMonths,
} from "./chart";
export type {
  BarChartProps,
  DataCell,
  DataDetailsProps,
  ExportRef,
  GaugeProps,
  KpiRingProps,
  LineChartProps,
  LineSeries,
  MonthRange,
  ProgressItem,
  ProgressListProps,
  VizEmptyProps,
} from "./chart";
export { Alert, Avatar, Badge, Card, Modal, Skeleton, ToastProvider, UserPhoto, alertVariants, badgeVariants, useToast, useToastStore } from "./feedback";
export type {
  AlertProps,
  AlertTone,
  AvatarProps,
  BadgeProps,
  BadgeTone,
  CardProps,
  ModalProps,
  SkeletonProps,
  ToastItem,
  ToastOptions,
  ToastProviderProps,
  ToastState,
  UserPhotoProps,
} from "./feedback";
export { Field, Input, Label, Select, Textarea } from "./field";
export type { FieldProps, InputProps, LabelProps, SelectProps, TextareaProps } from "./field";
export { ConfirmDialog } from "./confirm-dialog";
export type { ConfirmDialogProps } from "./confirm-dialog";
export { Icon } from "./icon";
export type { IconProps } from "./icon";
export { PasswordInput } from "./password-input";
export type { PasswordInputProps } from "./password-input";
export { ICON_NAMES } from "./icons";
export type { IconName } from "./icons";
export { DateCell, IconAction, IdChip, NumChip, Pager, Person, WhoChip, paginate } from "./table";
export type { ChipProps, DateCellProps, IconActionProps, Page, PagerProps, PersonProps, WhoChipProps } from "./table";
export { PhotoStack } from "./photo-stack";
export type { PhotoStackProps, StackPhoto } from "./photo-stack";

/* Composants animés beUI (source copiée dans ./motion, adaptée à React 18) */
export { AnimatedNumber } from "./motion/animated-number";
export type { AnimatedNumberProps } from "./motion/animated-number";
export { CommandPalette } from "./motion/command-palette";
export type { CommandItem, CommandPaletteProps } from "./motion/command-palette";
export { Loader } from "./motion/loader";
export type { LoaderProps, LoaderVariant } from "./motion/loader";
export { NumberTicker } from "./motion/number-ticker";
export type { NumberTickerProps } from "./motion/number-ticker";
export { Tooltip, TooltipProvider } from "./motion/tooltip";
export type { TooltipProps } from "./motion/tooltip";
export {
  AnimatedSidebar,
  AnimatedSidebarContent,
  AnimatedSidebarFooter,
  AnimatedSidebarGroup,
  AnimatedSidebarGroupContent,
  AnimatedSidebarGroupLabel,
  AnimatedSidebarHeader,
  AnimatedSidebarMenu,
  AnimatedSidebarMenuButton,
  AnimatedSidebarMenuItem,
  AnimatedSidebarProvider,
  AnimatedSidebarRail,
  AnimatedSidebarTrigger,
  useAnimatedSidebar,
} from "./motion/animated-sidebar";
export type { AnimatedSidebarMenuButtonProps, AnimatedSidebarProps, AnimatedSidebarProviderProps } from "./motion/animated-sidebar";
export { CenterMorphModal, CenterMorphModalClose, CenterMorphModalContent, CenterMorphModalTrigger } from "./motion/center-morph-modal";
export type { CenterMorphModalContentProps, CenterMorphModalProps } from "./motion/center-morph-modal";
export { Drawer } from "./motion/drawer";
export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./motion/dropdown-menu";
export type { DrawerProps } from "./motion/drawer";
export { Tabs, TabsContent, TabsList, TabsTrigger } from "./motion/tabs";
export { Accordion, AccordionItem } from "./accordion";
export type { AccordionItemProps } from "./accordion";
export { FileUpload } from "./motion/file-upload";
export type { FileUploadItem } from "./motion/file-upload";
export { BEUI_MESSAGES_FR } from "./motion/messages-fr";
