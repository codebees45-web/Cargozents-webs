// Categories the booking form offers as chips have their own labels.
const CATEGORY_KEYS = {
  Others: 'book.catGeneral',
  Furniture: 'book.catFurniture',
  'Construction Materials': 'book.catBuilding',
};

/**
 * What a load is, as the customer named it ("Rice bags"), with its category
 * as extra detail when it adds something ("Rice bags (Food Grains)").
 * `s` is a shipment, or anything with goodsType and goodsCategory.
 */
export const goodsText = (t, s) => {
  const name = String(s?.goodsType || '').trim();
  const category = String(s?.goodsCategory || '').trim();
  if (!category || category === 'Others' || category.toLowerCase() === name.toLowerCase()) return name;
  const label = CATEGORY_KEYS[category] ? t(CATEGORY_KEYS[category]) : category;
  return name ? t('driver.goodsWithCategory', { name, category: label }) : label;
};
