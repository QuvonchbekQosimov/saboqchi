const labels = new Map(Object.entries({
  "Drawing canvas":"Chizish doskasi",
  "Click and drag, release when you're finished":"Bosing va sudrang, chizib bo‘lgach qo‘yib yuboring",
  "To move canvas, hold mouse wheel or spacebar while dragging, or use the hand tool":"Doskani surish uchun sichqoncha g‘ildiragini yoki probelni bosib sudrang. Surish asbobidan ham foydalanishingiz mumkin.",
  "Click to start multiple points, drag for single line":"Bir nechta nuqta uchun bosing, bitta chiziq uchun sudrang",
  "Click to place the image, or click and drag to set its size manually":"Rasmni qo‘yish uchun bosing yoki o‘lchamini belgilash uchun sudrang",
  "Keep selected tool active after drawing":"Chizgandan keyin tanlangan asbobni faol qoldirish",
  "Undo":"Bekor qilish", "Redo":"Qayta tiklash", "Zoom in":"Yaqinlashtirish",
  "Zoom out":"Uzoqlashtirish", "Reset zoom":"Masshtabni tiklash",
  "Canvas actions":"Doska amallari", "Selected shape actions":"Tanlangan shakl amallari",
  "Shapes":"Shakllar", "Selection":"Tanlash", "Hand (panning tool)":"Surish",
  "Rectangle":"To‘rtburchak", "Diamond":"Romb", "Ellipse":"Ellips",
  "Arrow":"Strelka", "Line":"Chiziq", "Draw":"Chizish", "Text":"Matn",
  "Insert image":"Rasm qo‘shish", "Eraser":"O‘chirg‘ich", "Frame tool":"Ramka",
  "Library":"Kutubxona", "Main menu":"Asosiy menyu", "Help":"Yordam",
  "Load":"Ochish", "Save to...":"Faylga saqlash", "Export image":"Rasmga eksport qilish",
  "Clear canvas":"Doskani tozalash", "Canvas background":"Doska foni",
  "Stroke":"Kontur", "Background":"Fon", "Opacity":"Shaffoflik",
  "Stroke width":"Chiziq qalinligi", "Stroke style":"Chiziq uslubi",
  "Fill":"To‘ldirish", "Font size":"Matn o‘lchami", "Layers":"Qatlamlar",
  "Align":"Tekislash", "Delete":"O‘chirish", "Copy":"Nusxalash", "Paste":"Joylashtirish",
}));

const attributes = ['title', 'aria-label', 'data-title'];
const picker = attributes.map(name => '[' + name + ']').join(',');
const userInput = 'textarea,input,[contenteditable=true],.excalidraw-textEditorContainer';

function translate(value) {
  if (!value) return value;
  const normalized = value.trim().replaceAll('’', "'");
  if (labels.has(normalized)) return value.replace(value.trim(), labels.get(normalized));
  const suffix = normalized.indexOf(' — ');
  if (suffix !== -1 && labels.has(normalized.slice(0,suffix))) {
    return labels.get(normalized.slice(0,suffix)) + normalized.slice(suffix);
  }
  const shortcut = /^(.*?)\s*\(([^)]+)\)$/.exec(normalized);
  return shortcut && labels.has(shortcut[1]) ? labels.get(shortcut[1]) + ' (' + shortcut[2] + ')' : value;
}

export function localizeBoard(root) {
  function update(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.parentElement?.closest(userInput)) return;
      const value = translate(node.data);
      if (value !== node.data) node.data = value;
      return;
    }
    if (!(node instanceof Element)) return;
    for (const target of [node, ...node.querySelectorAll(picker)]) {
      for (const attr of attributes) {
        const original = target.getAttribute(attr);
        const translated = translate(original);
        if (translated !== original) target.setAttribute(attr, translated);
      }
    }
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) update(walker.currentNode);
  }
  update(root);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'childList') record.addedNodes.forEach(update);
      else if (record.type === 'attributes') {
        const value = record.target.getAttribute(record.attributeName);
        const translated = translate(value);
        if (translated !== value) record.target.setAttribute(record.attributeName, translated);
      } else update(record.target);
    }
  });
  observer.observe(root, {attributes:true, attributeFilter:attributes, childList:true, subtree:true, characterData:true});
  return () => observer.disconnect();
}
