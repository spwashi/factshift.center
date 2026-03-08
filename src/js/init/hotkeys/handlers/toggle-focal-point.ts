export const toggleFocalPoint = () => {
  const button = document.querySelector<HTMLButtonElement>('#focal-square');
  if (!button) {
    return;
  }
  const wasInactive          = button.dataset.focalStatus !== 'active';
  const nextStatus           = !wasInactive ? 'inactive' : 'active';
  button.disabled            = nextStatus === 'inactive';
  button.dataset.focalStatus = nextStatus;
};
