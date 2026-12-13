import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';

export default function ShipperSupport() {
  const { t } = useTranslation(['dashboard', 'common']);
  const [formData, setFormData] = useState({ subject: '', category: 'Shipment Delay', priority: 'Medium', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false); // 🟢 Changed to showModal

  const handleInputChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Simulate API call
    setTimeout(() => {
      setIsSubmitting(false);
      setShowModal(true); // 🟢 Show the centered popup
      setFormData({ subject: '', category: 'Shipment Delay', priority: 'Medium', message: '' });
    }, 1200);
  };

  return (
    <DashboardLayout title={t('dashboard:auto.shippersupport', "Shipper Support")} subtitle={t('dashboard:auto.openaticketford', "Open a ticket for dispatch, pricing, or transit inquiries.")}>
      <div className="max-w-4xl pb-10 relative">
        
        {/* 🟢 NEW CENTERED POPUP MODAL */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
            <div className="bg-background rounded-2xl shadow-2xl w-full max-w-sm p-8 text-center animate-in fade-in zoom-in duration-200">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent/20 mb-5">
                <svg className="h-8 w-8 text-accent" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              </div>
              <h3 className="text-xl font-extrabold text-primary mb-2">{t('dashboard:auto.ticketbooked', "Ticket Booked!")}</h3>
              <p className="text-sm text-[#5B7A70] mb-8 leading-relaxed">{t('dashboard:auto.yourticketisboo', "Your ticket is booked. We will take action soon.")}</p>
              <button
                onClick={() => setShowModal(false)}
                className="w-full rounded-lg bg-primary py-3.5 text-sm font-bold text-secondary transition-all hover:bg-primary/90 shadow-md"
              >{t('dashboard:auto.okay', "Okay")}</button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 bg-secondary/10 rounded-xl border border-primary/10 p-8 shadow-sm">
            <h2 className="text-lg font-bold text-primary mb-6">{t('dashboard:auto.createsupportti', "Create Support Ticket")}</h2>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-bold tracking-wider text-[#5B7A70] uppercase mb-2">{t('dashboard:auto.subject', "Subject")}</label>
                <input type="text" name="subject" required value={formData.subject} onChange={handleInputChange} className="w-full px-4 py-2.5 text-sm rounded-lg border border-primary/10 focus:outline-none focus:border-accent bg-background text-primary" placeholder={t('dashboard:auto.egdelayeddriver', "e.g. Delayed driver pickup for Order #4592")} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold tracking-wider text-[#5B7A70] uppercase mb-2">{t('dashboard:auto.category', "Category")}</label>
                  <select name="category" value={formData.category} onChange={handleInputChange} className="w-full px-4 py-2.5 text-sm rounded-lg border border-primary/10 focus:outline-none focus:border-accent bg-background text-primary">
                    <option value="Shipment Delay">Shipment Delay / Transit</option>
                    <option value="Pricing & Bidding">Pricing & Bids</option>
                    <option value="Billing & Invoicing">Billing & Invoicing</option>
                    <option value="Platform Technical Issue">{t('dashboard:auto.apptechnicaliss', "App Technical Issue")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold tracking-wider text-[#5B7A70] uppercase mb-2">{t('dashboard:auto.priority', "Priority")}</label>
                  <select name="priority" value={formData.priority} onChange={handleInputChange} className="w-full px-4 py-2.5 text-sm rounded-lg border border-primary/10 focus:outline-none focus:border-accent bg-background text-primary">
                    <option value="High">High (Urgent)</option>
                    <option value="Medium">{t('dashboard:auto.medium', "Medium")}</option>
                    <option value="Low">{t('dashboard:auto.low', "Low")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold tracking-wider text-[#5B7A70] uppercase mb-2">{t('dashboard:auto.detailedmessage', "Detailed Message")}</label>
                <textarea name="message" required rows="4" value={formData.message} onChange={handleInputChange} className="w-full px-4 py-3 text-sm rounded-lg border border-primary/10 focus:outline-none focus:border-accent bg-background text-primary resize-none" placeholder={t('dashboard:auto.providedetailed', "Provide detailed information, vehicle load status, or container IDs...")} />
              </div>

              <button type="submit" disabled={isSubmitting} className="w-full min-h-[44px] py-3 bg-primary hover:bg-primary/95 text-secondary font-bold rounded-lg transition-all text-sm shadow-sm">
                {isSubmitting ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </form>
          </div>

          <div className="bg-accent/10 border border-accent/20 rounded-xl p-6 h-fit">
            <h3 className="font-bold text-primary text-sm mb-3">{t('dashboard:auto.priorityshipper', "Priority Shipper Desk")}</h3>
            <p className="text-xs text-[#5B7A70] leading-relaxed mb-4">{t('dashboard:auto.premiumshippers', "Premium shippers can bypass standard support tickets and call support operations directly.")}</p>
            <a href="tel:+918005551111" className="flex items-center justify-center w-full min-h-[44px] py-2.5 bg-primary text-secondary text-xs font-bold rounded-lg shadow-sm">
              📞 +91 800-555-1111
            </a>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}