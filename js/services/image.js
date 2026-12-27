// 把照片縮到適合上傳的大小並轉成 JPEG。
// 重新輸出也會去掉照片裡的拍攝地點等資訊。
const MAX_SIDE = 1600;

export async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    return { dataUrl, base64: dataUrl.split(',')[1], mime: 'image/jpeg' };
  } catch {
    throw new Error('這張圖片無法讀取，請換一張');
  } finally {
    URL.revokeObjectURL(url);
  }
}
