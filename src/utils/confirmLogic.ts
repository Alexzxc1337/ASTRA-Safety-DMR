export type ConfirmVariant = 'danger' | 'warning' | 'primary';

export interface ConfirmDialogConfig {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant: ConfirmVariant;
  onConfirm: () => void;
}

export function createDeleteConfirmation(
  itemType: string,
  itemName: string,
  onConfirm: () => void,
  confirmLabel = 'Delete'
): ConfirmDialogConfig {
  const cleanName = itemName.trim() || itemType;
  return {
    title: `Delete ${itemType}?`,
    message: `Are you sure you want to delete "${cleanName}"? This action cannot be undone.`,
    confirmLabel,
    cancelLabel: 'Cancel',
    variant: 'danger',
    onConfirm,
  };
}

export function createActionConfirmation(
  title: string,
  message: string,
  confirmLabel: string,
  variant: ConfirmVariant,
  onConfirm: () => void
): ConfirmDialogConfig {
  return {
    title,
    message,
    confirmLabel,
    cancelLabel: 'Cancel',
    variant,
    onConfirm,
  };
}
