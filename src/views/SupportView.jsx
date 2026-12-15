import { useState, useEffect } from 'react';
import { 
  HelpCircle, Search, MessageSquare, Phone, Mail, Clock, 
  ChevronDown, ChevronUp, Send, CheckCircle2, AlertCircle, FileText, Sparkles 
} from 'lucide-react';
import { supportAPI } from '../services/api';
import { isChatwootConfigured, openChatwootSupport } from '../components/ChatwootWidget';

const FAQ_DATA = [
  {
    id: 1,
    category: 'Billing & Wallet',
    question: 'How do courier shipping rates and wallet recharges work?',
    answer: 'SecureKaro provides deeply discounted freight rates from India\'s leading carriers (Delhivery, Shadowfax, Shiprocket, NimbusPost). Sellers recharge their prepaid wallet or pay per shipment to generate shipping labels and book pickups instantly.'
  },
  {
    id: 2,
    category: 'Payouts & COD',
    question: 'How does COD (Cash on Delivery) collection and remittance work?',
    answer: 'For COD shipments, our carrier partners collect cash from the consignee at doorstep delivery. Once delivered, the collected COD amount is reconciled and remitted directly to your registered bank account as per the standard courier remittance cycle (T+2 to T+4 business days).'
  },
  {
    id: 3,
    category: 'Logistics & Tracking',
    question: 'What happens if a courier partner delays pickup or delivery?',
    answer: 'Our live tracking system continuously monitors partner courier networks (Delhivery, Shadowfax, DTDC, Blue Dart). In case of delays, automated NDR (Non-Delivery Report) and logistics escalation alerts are triggered to expedite doorstep delivery.'
  },
  {
    id: 4,
    category: 'Disputes & Refunds',
    question: 'What is the policy for shipment cancellations and refunds?',
    answer: 'You can cancel any shipment booking prior to physical courier pickup for an instant 100% full refund credited back to your Closed Wallet for future bookings. Refunds for accidental or unutilized recharges can be requested back to your original payment method via Support.'
  },
  {
    id: 5,
    category: 'Logistics & Tracking',
    question: 'What should I do if a shipment is marked RTO (Return to Origin)?',
    answer: 'If the consignee is unavailable or rejects the parcel after 3 delivery attempts, the courier initiates RTO. You can track the reverse journey in real-time in the Return Orders section until the parcel is safely returned to your pickup warehouse.'
  },
  {
    id: 6,
    category: 'Account & Compliance',
    question: 'Why is merchant business verification required for shipping?',
    answer: 'In compliance with Indian commercial carriage laws, GST, and carrier partner mandates, merchant verification ensures valid pickup manifests, accurate e-Way bills, and legitimate commercial freight carriage.'
  }
];

export default function SupportView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [expandedFaq, setExpandedFaq] = useState(null);

  // Ticket Form state
  const [ticketCategory, setTicketCategory] = useState('Payouts & Disbursal');
  const [ticketPriority, setTicketPriority] = useState('Normal');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [chatError, setChatError] = useState('');

  // User Tickets loaded from backend
  const [userTickets, setUserTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadTickets = async () => {
      try {
        setTicketsLoading(true);
        const res = await supportAPI.getMyTickets();
        if (active) {
          setUserTickets(res.data?.tickets || []);
        }
      } catch (err) {
        console.error('Failed to load support tickets:', err);
      } finally {
        if (active) setTicketsLoading(false);
      }
    };
    loadTickets();
    return () => { active = false; };
  }, []);

  const filteredFaqs = FAQ_DATA.filter(faq => {
    const matchesSearch = faq.question.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          faq.answer.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (honeypot.trim()) {
      setFormError('Invalid form submission.');
      return;
    }
    const cleanSubject = ticketSubject.trim();
    const cleanMessage = ticketMessage.trim();
    if (cleanSubject.length < 3) {
      setFormError('Please enter a subject of at least 3 characters.');
      return;
    }
    if (cleanMessage.length < 10) {
      setFormError('Please enter a detailed message of at least 10 characters.');
      return;
    }
    setFormError('');

    setSubmitting(true);
    try {
      const res = await supportAPI.createTicket({
        category: ticketCategory,
        priority: ticketPriority,
        subject: cleanSubject,
        message: cleanMessage
      });
      const created = res.data?.ticket;
      if (created) {
        setUserTickets(prev => [created, ...prev]);
        setTicketSubject('');
        setTicketMessage('');
        setToastMsg(`Support ticket ${created.ticketId} created successfully! Our team will respond shortly.`);
        setTimeout(() => setToastMsg(''), 5000);
      }
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to submit support ticket. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <HelpCircle className="w-7 h-7 text-[#1E56E3]" />
            Help & Support Center
          </h1>
          <p className="text-xs text-slate-500 mt-1">Get 24/7 assistance with courier tracking, delivery verification, payouts, and dispute resolution.</p>
        </div>
        {isChatwootConfigured() && (
          <button
            type="button"
            onClick={() => {
              const result = openChatwootSupport();
              if (!result?.ok) {
                if (result?.reason === 'loading') {
                  setToastMsg('Connecting to live chat... it will open in a moment.');
                  setTimeout(() => setToastMsg(''), 4000);
                } else {
                  setChatError('Live chat widget could not load (check ad-blocker or Chatwoot domain/token). You can submit a support ticket below.');
                }
              }
            }}
            className="px-4 py-2.5 bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition flex items-center gap-2 self-start sm:self-auto cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Start Live Chat</span>
          </button>
        )}
      </div>

      {toastMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {chatError && (
        <div role="alert" className="p-4 rounded-2xl bg-rose-50 text-rose-800 text-xs font-bold border border-rose-200 flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{chatError}</span>
        </div>
      )}

      {/* Top 3 Quick Contact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex items-start gap-4 hover:shadow-md transition">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold shrink-0">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm">24/7 Email Support</h3>
            <p className="text-xs text-blue-600 font-bold mt-0.5">support@securekaro.in</p>
            <p className="text-[11px] text-slate-500 mt-1">Priority ticket responses delivered directly to your inbox.</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex items-start gap-4 hover:shadow-md transition">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <Phone className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm">Customer Helpline</h3>
            <a 
              href="tel:18007233227" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs text-emerald-700 font-extrabold mt-0.5 hover:underline block font-mono"
            >
              1800-723-3227
            </a>
            <p className="text-[11px] text-slate-500 mt-1">All-India Toll-Free Logistics Customer Helpline.</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex items-start gap-4 hover:shadow-md transition">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm">Avg. Response Time</h3>
            <p className="text-xs text-purple-700 font-extrabold mt-0.5">Under 2 Hours</p>
            <p className="text-[11px] text-slate-500 mt-1">Dedicated logistics specialist assigned to every ticket.</p>
          </div>
        </div>
      </div>

      {/* Main Grid: FAQ Accordion + Ticket Submission Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Knowledge Base / FAQ (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                Frequently Asked Questions
              </h2>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] font-semibold">
                {['All', 'Billing & Wallet', 'Payouts & COD', 'Logistics & Tracking', 'Disputes & Refunds', 'Account & Compliance'].map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl transition shrink-0 ${
                      selectedCategory === cat
                        ? 'bg-[#1E56E3] text-white font-bold shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search help articles (e.g. payout, refund, tracking)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
              />
            </div>

            {/* FAQ List Accordion */}
            <div className="space-y-3">
              {filteredFaqs.length > 0 ? (
                filteredFaqs.map(faq => {
                  const isOpen = expandedFaq === faq.id;
                  return (
                    <div
                      key={faq.id}
                      className="border border-slate-200/70 rounded-2xl overflow-hidden transition bg-slate-50/50 hover:bg-white"
                    >
                      <button
                        onClick={() => setExpandedFaq(isOpen ? null : faq.id)}
                        className="w-full p-4 text-left flex items-center justify-between gap-3 text-xs font-bold text-slate-900"
                      >
                        <span className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#1E56E3] shrink-0"></span>
                          {faq.question}
                        </span>
                        {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />}
                      </button>

                      {isOpen && (
                        <div className="px-4 pb-4 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100 bg-white">
                          <p>{faq.answer}</p>
                          <span className="inline-block mt-3 text-[10px] font-bold text-[#1E56E3] bg-blue-50 px-2 py-0.5 rounded-md">
                            Category: {faq.category}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="p-8 text-center text-slate-400 text-xs font-medium">
                  No matching help articles found. Create a support ticket below for direct assistance!
                </div>
              )}
            </div>
          </div>

          {/* User Active Tickets Table */}
          <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#1E56E3]" />
                My Support Tickets
              </h2>
              {userTickets.length > 0 && (
                <span className="text-[10px] font-bold bg-blue-50 text-[#1E56E3] px-2.5 py-0.5 rounded-full">
                  {userTickets.length} {userTickets.length === 1 ? 'Ticket' : 'Tickets'}
                </span>
              )}
            </div>

            {ticketsLoading ? (
              <div className="py-10 text-center text-xs font-semibold text-slate-400">
                Loading your support tickets...
              </div>
            ) : userTickets.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400">
                      <th className="py-2.5 px-3">Ticket ID</th>
                      <th className="py-2.5 px-3">Subject</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {userTickets.map(tkt => (
                      <tr key={tkt._id || tkt.ticketId} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-3 font-mono font-bold text-[#1E56E3] whitespace-nowrap">{tkt.ticketId}</td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{tkt.subject}</div>
                          {tkt.adminReply && (
                            <div className="mt-1 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-1">
                              <span className="font-bold">Support Reply:</span> {tkt.adminReply}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-500 text-[11px]">{tkt.category}</td>
                        <td className="py-3 px-3">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                            tkt.status === 'Resolved' || tkt.status === 'Closed' ? 'bg-emerald-100 text-emerald-800' :
                            tkt.status === 'In Progress' ? 'bg-amber-100 text-amber-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {tkt.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-400 text-[11px] whitespace-nowrap">
                          {tkt.createdAt ? new Date(tkt.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-10 px-4 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/60">
                <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
                <p className="text-xs font-semibold text-slate-700">No support tickets yet</p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-sm mx-auto">
                  Have an inquiry or need assistance with a shipment? Submit a ticket using the form on the right.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Ticket Submission Form (1 Col) */}
        <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-5 h-fit">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#1E56E3]" />
              Create Support Ticket
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">Submit an inquiry directly to our support resolution managers.</p>
          </div>

          <form onSubmit={handleCreateTicket} className="space-y-4">
            <input
              type="text"
              name="_hp_field"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }}
            />
            {formError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Category</label>
              <select
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:bg-white"
              >
                <option value="Payouts & Disbursal">Payouts & Disbursal</option>
                <option value="Logistics & Delivery Delay">Logistics & Delivery Delay</option>
                <option value="Return & Reverse Logistics Assistance">Return & Reverse Logistics Assistance</option>
                <option value="Account & KYC Setup">Account & KYC Setup</option>
                <option value="Other Inquiries">Other Inquiries</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority Level</label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {['Normal', 'High', 'Urgent'].map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTicketPriority(p)}
                    className={`py-2 rounded-xl font-bold transition text-[11px] ${
                      ticketPriority === p
                        ? p === 'Urgent' ? 'bg-rose-600 text-white shadow-sm' : 'bg-[#1E56E3] text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                required
                placeholder="Brief summary of your query..."
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Detailed Message</label>
              <textarea
                rows="4"
                required
                placeholder="Include Shipment ID (e.g. SPL-XXXX) or specific details..."
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:bg-white"
              ></textarea>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-2"
            >
              {submitting ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Submit Ticket</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
