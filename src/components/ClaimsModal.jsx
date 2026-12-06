import { useState, useEffect } from 'react';
import { ShieldAlert, Eye, CheckCircle2, AlertCircle } from 'lucide-react';
import { claimAPI } from '../services/api';

export default function ClaimsModal({ onSelectShipment }) {
  const [claimsList, setClaimsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadClaims = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await claimAPI.getMyClaims();
        if (active) {
          setClaimsList(res.data?.claims || []);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error || 'Failed to load dispute claims.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadClaims();
    return () => { active = false; };
  }, []);

  const activeCount = claimsList.filter((c) => c.status === 'Under Review').length;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            Dispute Claims & Resolutions
            <span className="bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold px-2.5 py-0.5 rounded-full">
              {activeCount} Active {activeCount === 1 ? 'Claim' : 'Claims'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">Disputed order funds remain safely protected while claims are reviewed by support specialists.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs font-semibold text-slate-400">
          Loading your dispute claims...
        </div>
      ) : claimsList.length === 0 ? (
        <div className="py-14 px-6 text-center bg-white rounded-3xl border border-dashed border-slate-200">
          <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto mb-2.5" />
          <p className="text-sm font-bold text-slate-800">No dispute claims filed</p>
          <p className="text-xs text-slate-500 mt-1">You have no active or historical dispute claims on your account.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {claimsList.map((claim) => (
            <div key={claim.claimId} className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6 hover:border-slate-300 transition">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold shrink-0 mt-1">
                  <ShieldAlert className="w-6 h-6" />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="font-extrabold text-slate-900 text-sm">{claim.claimId}</h3>
                    <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">{claim.shipmentId}</span>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      claim.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                      claim.status === 'Rejected' ? 'bg-slate-100 text-slate-700' :
                      'bg-amber-100 text-amber-800'
                    }`}>
                      {claim.status}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-slate-800">Reason: {claim.reason}</p>
                  {claim.description && <p className="text-xs text-slate-500 max-w-2xl">{claim.description}</p>}
                  {claim.arbitratorNotes && (
                    <p className="text-[11px] text-blue-700 bg-blue-50/70 px-2.5 py-1 rounded-lg max-w-2xl">
                      Arbitrator Note: {claim.arbitratorNotes}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 font-medium">
                    Filed as <span className="text-slate-700 font-semibold capitalize">{claim.role}</span> on{' '}
                    {claim.createdAt ? new Date(claim.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6 shrink-0">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Order Value</span>
                  <span className="text-lg font-extrabold text-slate-900">
                    ₹{Number(claim.amount || 0).toLocaleString('en-IN')}
                  </span>
                </div>

                {onSelectShipment && (
                  <button
                    onClick={() => onSelectShipment({ shipmentId: claim.shipmentId, status: claim.shipmentStatus || 'Locked', amount: claim.amount || 0 })}
                    className="px-4 py-2 bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-md shadow-blue-500/20"
                  >
                    <Eye className="w-4 h-4" />
                    <span>View Details</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
