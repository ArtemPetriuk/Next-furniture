# Модель пуфа (Blender)

Модель пуфа для 3D-в'ювера будується скриптом за фото товару. Готові GLB лежать у `public/models/`.

1. Текстури з фото (букле, горіх, пледи) — потрібні Pillow і numpy:

   ```
   py scripts/blender/prep_textures.py public/images <tex_dir>
   ```

2. Модель, запікання тканини, експорт GLB і контрольний рендер (Blender 5.3):

   ```
   blender -b --factory-startup -P scripts/blender/build_pufa.py -- 0.8 public/models/pufa-80.glb <tex_dir> <render_prefix>
   blender -b --factory-startup -P scripts/blender/build_pufa.py -- 0.4 public/models/pufa-40.glb <tex_dir>
   ```

Тканина в GLB сіра: колір товару задає `pufa-model.tsx`. Кришка — вузол `Lid` з віссю на задньому краї.
Розміри в `pufa-model.tsx` мають збігатися з константами в `build_pufa.py`.
