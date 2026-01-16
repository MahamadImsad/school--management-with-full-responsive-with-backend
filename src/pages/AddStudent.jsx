// cspell:ignore mohalla
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { User, Upload, MapPin, Phone, CreditCard, Users, CheckCircle } from 'lucide-react';

export default function AddStudent() {
  const { school } = useOutletContext();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [classList, setClassList] = useState([]);
  
  // New State for Free Admission
  const [isFreeAdmission, setIsFreeAdmission] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '', blood_group: '', dob: '', gender: 'Male', photo_url: '',
    father_name: '', father_occupation: '', father_designation: '', father_dept: '',
    mother_name: '', mother_occupation: '', mother_designation: '', mother_dept: '',
    class_grade: '', previous_school: '', 
    perm_house: '', perm_mohalla: '', perm_post: '', perm_dist: '',
    temp_house: '', temp_mohalla: '', temp_post: '', temp_dist: '',
    mobile_1: '', mobile_2: '', nationality: 'Indian', state: 'Bihar', 
    religion: '', caste: '', category: 'General', guardian_name: '', guardian_relation: '',
    total_fee: '', taken_fee: ''
  });

  useEffect(() => {
    async function getClasses() {
      if (!school) return;
      const { data } = await supabase.from('classes').select('*').eq('school_id', school.id).order('id');
      
      if (data && data.length > 0) {
        setClassList(data);
      } else {
        const defaults = Array.from({length: 10}, (_, i) => ({
          id: i + 1, 
          class_name: `Class ${i + 1}`, 
          standard_fee: 500 + (i * 50)
        }));
        setClassList(defaults);
      }
    }
    getClasses();
  }, [school]);

  const handlePhotoUpload = async (e) => {
    try {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true);
        
        const fileExt = file.name.split('.').pop();
        const fileName = `${school.id}/${Date.now()}.${fileExt}`;
        
        const { error } = await supabase.storage.from('student-photos').upload(fileName, file);
        if (error) throw error;
        
        const { data } = supabase.storage.from('student-photos').getPublicUrl(fileName);
        setFormData(prev => ({ ...prev, photo_url: data.publicUrl }));
    } catch (err) { alert(err.message); } 
    finally { setUploading(false); }
  };

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  // Toggle Free Admission Logic
  const handleFreeAdmissionToggle = (e) => {
      const isFree = e.target.checked;
      setIsFreeAdmission(isFree);
      if (isFree) {
          setFormData(prev => ({ ...prev, taken_fee: '0' }));
      } else {
          setFormData(prev => ({ ...prev, taken_fee: '' }));
      }
  };

  const handleCopyAddress = (e) => {
    if (e.target.checked) {
        setFormData(prev => ({ ...prev, temp_house: prev.perm_house, temp_mohalla: prev.perm_mohalla, temp_post: prev.perm_post, temp_dist: prev.perm_dist }));
    } else {
        setFormData(prev => ({ ...prev, temp_house: '', temp_mohalla: '', temp_post: '', temp_dist: '' }));
    }
  };

  const handleClassChange = (e) => {
    const clsName = e.target.value;
    const cls = classList.find(c => c.class_name === clsName);
    setFormData(prev => ({ ...prev, class_grade: clsName, total_fee: cls ? cls.standard_fee : prev.total_fee }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!school) return alert("Please refresh the page.");
    
    setLoading(true);

    try {
        const feeTotal = parseFloat(formData.total_fee) || 0;
        // If free admission, feePaid is 0, otherwise parse input
        const feePaid = isFreeAdmission ? 0 : (parseFloat(formData.taken_fee) || 0);
        const timestamp = new Date().toISOString();

        const finalData = {
            school_id: school.id,
            full_name: formData.full_name, photo_url: formData.photo_url, class_grade: formData.class_grade,
            dob: formData.dob || null, gender: formData.gender, blood_group: formData.blood_group,
            father_name: formData.father_name, father_occupation: formData.father_occupation,
            mother_name: formData.mother_name, mother_occupation: formData.mother_occupation,
            guardian_name: formData.guardian_name || formData.father_name, guardian_relation: formData.guardian_relation || 'Father', guardian_contact: formData.mobile_1,
            mobile_1: formData.mobile_1, mobile_2: formData.mobile_2,
            permanent_address: `${formData.perm_house}, ${formData.perm_mohalla}, ${formData.perm_post}, ${formData.perm_dist}`,
            temporary_address: `${formData.temp_house}, ${formData.temp_mohalla}, ${formData.temp_post}, ${formData.temp_dist}`,
            fee_total: feeTotal, 
            fee_paid: feePaid,
            admission_date: timestamp
        };

        const { data: newStudent, error: studentError } = await supabase
            .from('students')
            .insert([finalData])
            .select()
            .single();

        if (studentError) throw studentError;

        // Only create a transaction record if fee was actually paid (> 0)
        if (feePaid > 0) {
            const { error: transError } = await supabase.from('fee_transactions').insert([{
                student_id: newStudent.id,
                amount: feePaid,
                payment_month: 'Admission',
                remarks: 'Initial Admission Payment',
                created_at: timestamp
            }]);
            if (transError) console.error("Failed to save transaction history", transError);
        }

        alert("Success! Student Admitted.");
        navigate('/'); 

    } catch (error) {
        alert(error.message);
    } finally {
        setLoading(false);
    }
  };

  if (!school) return <div className="p-10 text-center text-gray-500">Loading School Data...</div>;

  const inputClass = "w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all bg-white text-gray-800 text-sm disabled:bg-gray-100 disabled:text-gray-400";
  const labelClass = "block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wide";

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 font-sans">
      <div className="max-w-5xl mx-auto bg-white rounded-2xl shadow-xl overflow-hidden">
        
        {/* Header Section */}
        <div className="bg-indigo-900 text-white p-6 relative">
            <div className="flex flex-col items-center text-center justify-center z-10 relative">
                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-2">{school.name}</h1>
                <div className="flex items-center gap-2 text-indigo-200 text-sm md:text-base">
                    <MapPin size={16} />
                    <p>{school.address}</p>
                </div>
            </div>

            {/* Photo Upload */}
            <div className="mt-6 md:mt-0 md:absolute md:top-1/2 md:right-8 md:-translate-y-1/2 flex flex-col items-center">
                <div className="relative group cursor-pointer w-24 h-24 md:w-28 md:h-28">
                    <div className="w-full h-full rounded-full border-4 border-white/30 overflow-hidden bg-gray-200 shadow-inner">
                        {formData.photo_url ? (
                            <img src={formData.photo_url} className="w-full h-full object-cover" alt="Student" />
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-gray-400">
                                <User size={32} />
                            </div>
                        )}
                        {uploading && <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-xs">...</div>}
                    </div>
                    <input 
                        type="file" 
                        onChange={handlePhotoUpload} 
                        className="absolute inset-0 opacity-0 cursor-pointer" 
                        accept="image/*" 
                    />
                    <div className="absolute bottom-0 right-0 bg-white text-indigo-900 p-1.5 rounded-full shadow-lg pointer-events-none">
                        <Upload size={14} />
                    </div>
                </div>
                <span className="text-xs text-indigo-200 mt-2">Upload Photo</span>
            </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-8">
            
            {/* Student Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-6">
                    <label className={labelClass}>Full Name</label>
                    <input name="full_name" required onChange={handleChange} className={inputClass} placeholder="e.g. Student Name" />
                </div>
                <div className="md:col-span-3">
                    <label className={labelClass}>Date of Birth</label>
                    <input type="date" name="dob" onChange={handleChange} className={inputClass} />
                </div>
                <div className="md:col-span-3">
                    <label className={labelClass}>Gender</label>
                    <select name="gender" onChange={handleChange} className={inputClass}>
                        <option>Male</option><option>Female</option>
                    </select>
                </div>
            </div>

            {/* Academic Info */}
            <div className="bg-indigo-50 p-6 rounded-xl border border-indigo-100">
                <h3 className="text-lg font-bold text-indigo-900 mb-4 flex items-center gap-2">
                    <Users size={20}/> Academic Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className={labelClass}>Admission Class <span className="text-red-500">*</span></label>
                        <select name="class_grade" required onChange={handleClassChange} className={`${inputClass} border-indigo-200`}>
                            <option value="">Select Class</option>
                            {classList.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className={labelClass}>Previous School</label>
                        <input name="previous_school" onChange={handleChange} className={inputClass} placeholder="Previous School Name" />
                    </div>
                </div>
            </div>

            {/* Parents Info */}
            <div>
                <h3 className="text-lg font-bold text-gray-800 mb-4 pb-2 border-b border-gray-200">Parental Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <div>
                            <label className={labelClass}>Father's Name</label>
                            <input name="father_name" required onChange={handleChange} className={inputClass} />
                        </div>
                        <div>
                            <label className={labelClass}>Father's Occupation</label>
                            <input name="father_occupation" onChange={handleChange} className={inputClass} />
                        </div>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <label className={labelClass}>Mother's Name</label>
                            <input name="mother_name" onChange={handleChange} className={inputClass} />
                        </div>
                        <div>
                            <label className={labelClass}>Mother's Occupation</label>
                            <input name="mother_occupation" onChange={handleChange} className={inputClass} />
                        </div>
                    </div>
                </div>
            </div>

            {/* Address Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-gray-50 p-5 rounded-xl border border-gray-200">
                    <h3 className="font-bold text-gray-700 mb-4 flex items-center gap-2">
                        <MapPin size={18} /> Permanent Address
                    </h3>
                    <div className="space-y-3">
                        <input name="perm_house" onChange={handleChange} className={inputClass} placeholder="House No / Street" />
                        <input name="perm_mohalla" onChange={handleChange} className={inputClass} placeholder="Mohalla / Ward" />
                        <div className="grid grid-cols-2 gap-3">
                            <input name="perm_post" onChange={handleChange} className={inputClass} placeholder="Post Office" />
                            <input name="perm_dist" onChange={handleChange} className={inputClass} placeholder="District" />
                        </div>
                    </div>
                </div>

                <div className="bg-gray-50 p-5 rounded-xl border border-gray-200">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-bold text-gray-700 flex items-center gap-2">
                            <MapPin size={18} /> Current Address
                        </h3>
                        <label className="text-xs flex items-center gap-2 cursor-pointer bg-white px-3 py-1 rounded-full shadow-sm border border-gray-200 hover:bg-gray-100 transition">
                            <input type="checkbox" onChange={handleCopyAddress} className="rounded text-indigo-600 focus:ring-indigo-500" /> 
                            <span>Same as Permanent</span>
                        </label>
                    </div>
                    <div className="space-y-3">
                        <input name="temp_house" value={formData.temp_house} onChange={handleChange} className={inputClass} placeholder="House No / Street" />
                        <input name="temp_mohalla" value={formData.temp_mohalla} onChange={handleChange} className={inputClass} placeholder="Mohalla / Ward" />
                        <div className="grid grid-cols-2 gap-3">
                            <input name="temp_post" value={formData.temp_post} onChange={handleChange} className={inputClass} placeholder="Post Office" />
                            <input name="temp_dist" value={formData.temp_dist} onChange={handleChange} className={inputClass} placeholder="District" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Contact Info */}
            <div>
                 <h3 className="text-lg font-bold text-gray-800 mb-4 pb-2 border-b border-gray-200">Contact Details</h3>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="relative">
                        <label className={labelClass}>Primary Mobile</label>
                        <div className="relative">
                            <Phone className="absolute left-3 top-2.5 text-gray-400" size={18} />
                            <input name="mobile_1" required onChange={handleChange} className={`${inputClass} pl-10`} placeholder="10-digit number" />
                        </div>
                    </div>
                    <div>
                        <label className={labelClass}>Secondary Mobile</label>
                        <input name="mobile_2" onChange={handleChange} className={inputClass} placeholder="Optional" />
                    </div>
                 </div>
            </div>

            {/* Fees Section */}
            <div className="bg-linear-to-r from-gray-900 to-gray-800 p-6 rounded-xl text-white shadow-lg relative overflow-hidden">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold flex items-center gap-2 text-yellow-400">
                        <CreditCard size={20} /> Fee Payment
                    </h3>
                    
                    {/* Free Admission Toggle */}
                    <label className="flex items-center gap-2 cursor-pointer bg-white/10 px-3 py-1.5 rounded-lg border border-white/20 hover:bg-white/20 transition">
                        <input 
                            type="checkbox" 
                            checked={isFreeAdmission} 
                            onChange={handleFreeAdmissionToggle} 
                            className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500" 
                        />
                        <span className="text-xs font-bold text-white uppercase tracking-wider">Free Admission</span>
                    </label>
                </div>

                <div className="flex flex-col md:flex-row gap-8">
                    <div className="flex-1">
                        <label className="text-gray-400 text-xs uppercase font-bold tracking-wider">Total Yearly Fee</label>
                        <div className="flex items-center text-3xl font-bold mt-1">
                            <span className="text-gray-500 mr-2">₹</span>
                            <input name="total_fee" type="number" value={formData.total_fee} onChange={handleChange} className="bg-transparent outline-none w-full placeholder-gray-600" placeholder="0" />
                        </div>
                    </div>
                    <div className="hidden md:block w-px bg-gray-700"></div>
                    <div className="flex-1">
                        <label className={`text-xs uppercase font-bold tracking-wider ${isFreeAdmission ? 'text-gray-500' : 'text-green-400'}`}>Amount Paying Now</label>
                        <div className={`flex items-center text-3xl font-bold mt-1 ${isFreeAdmission ? 'text-gray-500' : 'text-green-400'}`}>
                            <span className="mr-2">₹</span>
                            <input 
                                name="taken_fee" 
                                type="number" 
                                value={isFreeAdmission ? 0 : formData.taken_fee}
                                required={!isFreeAdmission} 
                                disabled={isFreeAdmission}
                                onChange={handleChange} 
                                className="bg-transparent outline-none w-full placeholder-green-900/50 disabled:cursor-not-allowed" 
                                placeholder="0" 
                            />
                        </div>
                        {isFreeAdmission && <span className="text-xs text-yellow-400 mt-1 flex items-center gap-1"><CheckCircle size={12}/> Admission Fee Waived</span>}
                    </div>
                </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col md:flex-row gap-4 pt-4">
                <button type="submit" disabled={loading || uploading} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-indigo-200 transition transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed">
                    {loading ? 'Processing Admission...' : 'Confirm Admission'}
                </button>
                <button type="button" onClick={() => navigate('/')} className="px-8 py-4 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl font-bold transition">
                    Cancel
                </button>
            </div>
        </form>
      </div>
    </div>
  );
}
