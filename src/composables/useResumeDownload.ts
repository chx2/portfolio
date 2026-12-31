import { ref } from 'vue'
import { downloadResume } from '@/utils/resumePdf'

/** Builds and saves the résumé PDF, tracking progress for the button that asked */
export function useResumeDownload() {
  const preparing = ref(false)
  const failed = ref(false)

  async function download() {
    if (preparing.value) return
    preparing.value = true
    failed.value = false
    try {
      await downloadResume()
    } catch {
      failed.value = true
    } finally {
      preparing.value = false
    }
  }

  return { preparing, failed, download }
}
