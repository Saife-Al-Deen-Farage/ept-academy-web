export const INTENSIVE_COURSE_ID = '98e31344-753e-46bc-a902-b1b31d0aad31'
export const INTENSIVE_REEL_VIDEO_ID = 'N9xyDPTF44U'
export const INTENSIVE_REEL_URL = 'https://www.youtube.com/watch?v=N9xyDPTF44U'
export const INTENSIVE_REEL_TITLE = 'مبادرة EPT Academy لطلاب كل الكليات'
export const INTENSIVE_REEL_DISMISS_KEY = 'ept_intensive_reel_dismissed_v1'
export const INTENSIVE_REEL_EVENT = 'ept:open-course-reel'

export function openIntensiveReelModal() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(INTENSIVE_REEL_EVENT))
}
