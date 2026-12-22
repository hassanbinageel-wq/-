export const K_FORM = 'gh_checkout_v1'

/** يجهّز نموذج الطلب كهدية بالتغليف المختار (من «كوّن طقمك») دون المساس بباقي البيانات المحفوظة */
export function presetGiftWrap(wrapId: number) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(K_FORM) || localStorage.getItem(K_FORM) || '{}')
    sessionStorage.setItem(K_FORM, JSON.stringify({ ...saved, isGift: true, wrapId }))
  } catch {}
}
