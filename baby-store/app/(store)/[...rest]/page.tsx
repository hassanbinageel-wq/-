import { notFound } from 'next/navigation'

/** أي رابط غير معروف يصل لصفحة «غير موجودة» داخل المتجر بقائمته وبحثه */
export default function Unknown() {
  notFound()
}
