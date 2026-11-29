import { Capacitor } from '@capacitor/core'

/**
 * Hands a text file to the user. In the Android app the WebView ignores downloads, so the
 * file is written to the app cache and offered through the system share sheet; in a
 * browser, the Web Share API if it can share files, else a normal download.
 */
export async function shareFile(name: string, text: string, type = 'application/json') {
  if (Capacitor.isNativePlatform()) {
    const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 })
    await Share.share({ title: name, files: [uri] })
    return
  }
  const file = new File([text], name, { type })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] })
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
