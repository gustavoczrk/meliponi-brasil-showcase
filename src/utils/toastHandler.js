import toast from 'react-hot-toast';

const toastConfig = {
  position: 'top-right',
  duration: 4000,
};

export const notifySuccess = (message, duration = 3000) => {
  toast.success(message, {
    ...toastConfig,
    duration,
  });
};

export const notifyError = (message, duration = 4000) => {
  toast.error(message, {
    ...toastConfig,
    duration,
  });
};

export const notifyLoading = (message) => {
  return toast.loading(message, {
    ...toastConfig,
  });
};

export const dismissToast = (toastId) => {
  if (toastId) {
    toast.dismiss(toastId);
  }
};

export const updateToast = (toastId, options) => {
  if (toastId) {
    toast.remove(toastId);
    const { type, message, duration } = options;
    if (type === 'success') {
      notifySuccess(message, duration);
    } else if (type === 'error') {
      notifyError(message, duration);
    }
  }
};
