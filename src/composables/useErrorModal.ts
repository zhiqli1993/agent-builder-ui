import { ref } from 'vue'

interface ErrorModalState {
  visible: boolean
  title: string
  message: string
  type: 'error' | 'warning' | 'info'
}

interface ConfirmModalState {
  visible: boolean
  title: string
  message: string
  confirmText: string
  cancelText: string
  type: 'danger' | 'warning' | 'info'
  resolve?: (value: boolean) => void
}

const errorModalState = ref<ErrorModalState>({
  visible: false,
  title: '错误',
  message: '',
  type: 'error'
})

const confirmModalState = ref<ConfirmModalState>({
  visible: false,
  title: '确认',
  message: '',
  confirmText: '确定',
  cancelText: '取消',
  type: 'danger'
})

export function useErrorModal() {
  const showError = (message: string, title: string = '错误') => {
    errorModalState.value = {
      visible: true,
      title,
      message,
      type: 'error'
    }
  }

  const showWarning = (message: string, title: string = '警告') => {
    errorModalState.value = {
      visible: true,
      title,
      message,
      type: 'warning'
    }
  }

  const showInfo = (message: string, title: string = '提示') => {
    errorModalState.value = {
      visible: true,
      title,
      message,
      type: 'info'
    }
  }

  const showConfirm = (
    message: string,
    options: {
      title?: string
      confirmText?: string
      cancelText?: string
      type?: 'danger' | 'warning' | 'info'
    } = {}
  ): Promise<boolean> => {
    return new Promise((resolve) => {
      confirmModalState.value = {
        visible: true,
        title: options.title || '确认',
        message,
        confirmText: options.confirmText || '确定',
        cancelText: options.cancelText || '取消',
        type: options.type || 'danger',
        resolve
      }
    })
  }

  const handleConfirm = () => {
    if (confirmModalState.value.resolve) {
      confirmModalState.value.resolve(true)
    }
    confirmModalState.value.visible = false
    confirmModalState.value.resolve = undefined
  }

  const handleCancel = () => {
    if (confirmModalState.value.resolve) {
      confirmModalState.value.resolve(false)
    }
    confirmModalState.value.visible = false
    confirmModalState.value.resolve = undefined
  }

  return {
    errorModalState,
    confirmModalState,
    showError,
    showWarning,
    showInfo,
    showConfirm,
    handleConfirm,
    handleCancel
  }
}

