import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Boxes, Download, Minus, Package, Pencil, Plus, Search } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import ProductModal from '../components/common/ProductModal';
import StatCard from '../components/ui/StatCard';
import StickyActionBar from '../components/ui/StickyActionBar';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { getMyProducts, createProduct, updateProduct, deleteProduct } from '../services/productService';
import useVisiblePolling from '../hooks/useVisiblePolling';
import { toCsv, downloadCsv } from '../utils/csv';
import { flash } from '../utils/flash';

const LOW_STOCK = 10;
const isLow = (p) => p.isActive && p.stock <= LOW_STOCK;

const FILTERS = [
  { value: 'all', labelKey: 'shipper.filterAll', test: () => true },
  { value: 'active', labelKey: 'shipper.productsActive', test: (p) => p.isActive },
  { value: 'low_stock', labelKey: 'shipper.productsLow', test: isLow },
  { value: 'inactive', labelKey: 'shipper.productsHidden', test: (p) => !p.isActive },
];

const SORTS = {
  newest: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  name: (a, b) => String(a.name).localeCompare(String(b.name)),
  stock_asc: (a, b) => a.stock - b.stock,
  price_desc: (a, b) => b.price - a.price,
};

const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

/** The shipper's catalog: what buyers can see and order. */
export default function ShipperProducts() {
  const { t } = useTranslation('common');
  const [products, setProducts] = useState(null);
  const [failed, setFailed] = useState(null); // null | 'error' | 'forbidden'
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [query, setQuery] = useState('');
  const [modalTarget, setModalTarget] = useState(null); // null = closed, {} = new, product = edit
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      const { data } = await getMyProducts();
      setProducts(data.products || []);
    } catch (err) {
      setFailed(err?.response?.status === 403 ? 'forbidden' : 'error');
    }
  }, []);

  // Stock changes only from this screen or from orders; load once.
  useVisiblePolling(load, 0);

  const stats = useMemo(() => {
    const list = products || [];
    return { active: list.filter((p) => p.isActive).length, low: list.filter(isLow).length };
  }, [products]);

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.value === filter) || FILTERS[0];
    const q = query.trim().toLowerCase();
    return (products || [])
      .filter(f.test)
      .filter((p) => !q || [p.name, p.category].some((v) => v && String(v).toLowerCase().includes(q)))
      .sort(SORTS[sort] || SORTS.newest);
  }, [products, filter, query, sort]);

  const replace = (product) => setProducts((prev) => prev.map((p) => (p._id === product._id ? product : p)));

  const handleSave = async (payload) => {
    if (modalTarget?._id) {
      const { data } = await updateProduct(modalTarget._id, payload);
      replace(data.product);
    } else {
      const { data } = await createProduct(payload);
      setProducts((prev) => [data.product, ...(prev || [])]);
    }
  };

  const toggle = async (product) => {
    setBusyId(product._id);
    try {
      if (product.isActive) {
        await deleteProduct(product._id);
        replace({ ...product, isActive: false });
      } else {
        const { data } = await updateProduct(product._id, { isActive: true });
        replace(data.product);
      }
    } catch {
      flash.error(t('shipper.productUpdateFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const adjustStock = async (product, delta) => {
    const next = Math.max(0, (product.stock || 0) + delta);
    if (next === product.stock) return;
    setBusyId(product._id);
    replace({ ...product, stock: next });
    try {
      await updateProduct(product._id, { stock: next });
    } catch {
      replace(product);
      flash.error(t('shipper.stockUpdateFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    const csv = toCsv(
      ['Name', 'Category', 'Price (INR)', 'Unit', 'Stock', 'Weight per unit (kg)', 'Status'],
      visible.map((p) => [p.name, p.category, p.price, p.unit, p.stock, p.weightPerUnit, p.isActive ? 'Active' : 'Hidden'])
    );
    downloadCsv(csv, `products-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const iconBtn =
    'flex h-11 w-11 items-center justify-center rounded-xl border border-primary/15 text-primary transition hover:bg-secondary disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

  return (
    <DashboardLayout title={t('shipper.productsTitle')} subtitle={t('shipper.productsSubtitle')}>
      <div className="mx-auto max-w-2xl">
        {products === null && !failed ? (
          <SkeletonList count={4} label={t('ui.loading')} />
        ) : failed ? (
          <ErrorState body={failed === 'forbidden' ? t('shipper.notShipper') : undefined} onRetry={load} />
        ) : products.length === 0 ? (
          <EmptyState icon={Package} title={t('shipper.noProductsTitle')} body={t('shipper.noProductsBody')} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <StatCard label={t('shipper.productsActive')} value={stats.active} icon={Boxes} onClick={() => setFilter('active')} />
              <StatCard label={t('shipper.productsLow')} value={stats.low} icon={AlertTriangle} hint={t('shipper.lowHint', { n: LOW_STOCK })} onClick={() => setFilter('low_stock')} />
            </div>

            <div role="group" aria-label={t('shipper.filterLabel')} className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    filter === f.value ? 'border-primary bg-primary text-background' : 'border-primary/15 text-primary hover:border-primary/40'
                  }`}
                >
                  {t(f.labelKey)}
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <label htmlFor="product-search" className="sr-only">
                {t('shipper.searchProducts')}
              </label>
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  id="product-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('shipper.searchProducts')}
                  className="min-h-[48px] w-full rounded-xl border border-primary/15 bg-background pl-10 pr-4 text-base text-primary outline-none placeholder:text-muted focus:border-primary"
                />
              </div>
              <label htmlFor="product-sort" className="sr-only">
                {t('shipper.sortBy')}
              </label>
              <select
                id="product-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-h-[48px] rounded-xl border border-primary/15 bg-background px-3 text-base text-primary outline-none focus:border-primary"
              >
                <option value="newest">{t('shipper.sortNewest')}</option>
                <option value="name">{t('shipper.sortName')}</option>
                <option value="stock_asc">{t('shipper.sortStock')}</option>
                <option value="price_desc">{t('shipper.sortPrice')}</option>
              </select>
              <button
                type="button"
                onClick={exportCsv}
                disabled={!visible.length}
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border border-primary/15 px-3 text-sm font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                <span className="hidden sm:inline">{t('shipper.exportCsv')}</span>
                <span className="sr-only sm:hidden">{t('shipper.exportCsv')}</span>
              </button>
            </div>

            {visible.length === 0 ? (
              <p className="mt-6 text-sm text-muted">{t('shipper.noMatch')}</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {visible.map((p) => {
                  const low = isLow(p);
                  const busy = busyId === p._id;
                  return (
                    <li key={p._id} className="rounded-2xl border border-primary/10 bg-background p-4">
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-primary">{p.name}</p>
                          <p className="truncate text-sm text-muted">
                            {[p.category, p.weightPerUnit ? t('shipper.perUnitKg', { kg: p.weightPerUnit }) : ''].filter(Boolean).join(' · ')}
                          </p>
                          <p className="mt-1 text-base font-bold text-primary">
                            {money(p.price)} <span className="text-sm font-normal text-muted">/ {p.unit}</span>
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${p.isActive ? 'bg-secondary text-primary' : 'border border-primary/15 text-muted'}`}>
                          {p.isActive ? t('shipper.productsActive') : t('shipper.productsHidden')}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span id={`stock-${p._id}`} className="mr-1 text-sm text-muted">
                          {t('shipper.stock')}
                        </span>
                        <button type="button" onClick={() => adjustStock(p, -1)} disabled={busy || p.stock <= 0} aria-label={t('shipper.stockDown', { name: p.name })} className={iconBtn}>
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <span aria-labelledby={`stock-${p._id}`} aria-live="polite" className="min-w-[3ch] text-center text-base font-semibold text-primary">
                          {p.stock}
                        </span>
                        <button type="button" onClick={() => adjustStock(p, 1)} disabled={busy} aria-label={t('shipper.stockUp', { name: p.name })} className={iconBtn}>
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {low && (
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                            {t('shipper.lowStock')}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setModalTarget(p)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-primary/15 px-3 text-sm font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          {t('shipper.edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggle(p)}
                          disabled={busy}
                          className={`min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-semibold transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                            p.isActive ? 'border-danger/40 text-danger' : 'border-primary/15 text-primary'
                          }`}
                        >
                          {p.isActive ? t('shipper.hideProduct') : t('shipper.showProduct')}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      {!failed && products !== null && (
        <StickyActionBar keepTabs primary={{ label: t('shipper.addProduct'), onClick: () => setModalTarget({}) }} />
      )}

      {modalTarget && <ProductModal product={modalTarget._id ? modalTarget : null} onSubmit={handleSave} onClose={() => setModalTarget(null)} />}
    </DashboardLayout>
  );
}
