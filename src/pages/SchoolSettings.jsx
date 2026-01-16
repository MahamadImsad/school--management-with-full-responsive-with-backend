import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Save, Building, MapPin, Loader2 } from 'lucide-react';

export default function SchoolSettings() {
  const { school } = useOutletContext();
  const [loading, setLoading] = useState(false);
  
  // Form State
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');

  // Load existing data when page opens
  useEffect(() => {
    if (school) {
      setName(school.name || '');
      setAddress(school.address || '');
    }
  }, [school]);

  // Function to save to database
  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase
        .from('schools')
        .update({ 
            name: name,
            address: address 
        })
        .eq('id', school.id);

      if (error) throw error;

      alert('Success! School details updated. The new address will now appear on all receipts.');
      window.location.reload(); // Reload to reflect changes in the sidebar/header immediately
    } catch (error) {
      alert('Error updating settings: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  if (!school) return <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-indigo-600"/></div>;

  return (
    <div className="max-w-2xl mx-auto py-8">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-6">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Building className="text-indigo-400" /> 
            School Configuration
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            These details will be used on Receipts, Exam Results, and the Dashboard.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleUpdate} className="p-8 space-y-6">
          
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 uppercase tracking-wide">School Name</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none font-semibold text-slate-800"
              placeholder="e.g. Bharat Baba School"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 uppercase tracking-wide flex items-center gap-2">
              <MapPin size={16} /> School Address
            </label>
            <textarea 
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none text-slate-700"
              placeholder="e.g. 123 Main Street, Kathmandu, Nepal"
              required
            />
            <p className="text-xs text-slate-500">
              * This address will be printed on all student fee receipts.
            </p>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-70 shadow-lg shadow-indigo-200"
          >
            {loading ? <Loader2 className="animate-spin" /> : <Save size={20} />}
            Save Changes
          </button>
        </form>
      </div>
    </div>
  );
}
