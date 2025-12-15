<script setup lang="ts">
import Sidebar from '@/components/layout/Sidebar.vue'
import Header from '@/components/layout/Header.vue'
import ErrorModal from '@/components/common/ErrorModal.vue'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import { useErrorModal } from '@/composables/useErrorModal'

const { errorModalState, confirmModalState, handleConfirm, handleCancel } = useErrorModal()
</script>

<template>
  <div class="app-container bg-gradient bg-grid">
    <Sidebar />
    <div class="main-wrapper">
      <Header />
      <main class="main-content">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
    <ErrorModal
      v-model:visible="errorModalState.visible"
      :title="errorModalState.title"
      :message="errorModalState.message"
      :type="errorModalState.type"
    />
    <ConfirmModal
      v-model:visible="confirmModalState.visible"
      :title="confirmModalState.title"
      :message="confirmModalState.message"
      :confirm-text="confirmModalState.confirmText"
      :cancel-text="confirmModalState.cancelText"
      :type="confirmModalState.type"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>

<style scoped>
.app-container {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.main-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.main-content {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>


