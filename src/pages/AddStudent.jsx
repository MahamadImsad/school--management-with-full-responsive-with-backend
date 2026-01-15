/* cspell:ignore aadhar mohalla */
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, useOutletContext } from 'react-router-dom';

export default function AddStudent() {
  const { school } = useOutletContext();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [classList, setClassList] = useState([]);

  const [formData, setFormData] = useState({
    full_name: '', aadhar_no: '', blood_group: '', dob: '', gender: 'Male', photo_url: '',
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
        const fileName = `${school.id}/${Date.now()}.${file.name.split('.').pop()}`;
        const { error } = await supabase.storage.from('student-photos').upload(fileName, file);
        if (error) throw error;
        const { data } = supabase.storage.from('student-photos').getPublicUrl(fileName);
        setFormData(prev => ({ ...prev, photo_url: data.publicUrl }));
    } catch (err) { alert(err.message); } 
    finally { setUploading(false); }
  };

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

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
    
    if(formData.aadhar_no && formData.aadhar_no.length !== 16) {
        return alert("Aadhar number must be exactly 16 digits.");
    }

    setLoading(true);

    try {
        const feeTotal = parseFloat(formData.total_fee) || 0;
        const feePaid = parseFloat(formData.taken_fee) || 0;

        const finalData = {
            school_id: school.id,
            full_name: formData.full_name, photo_url: formData.photo_url, class_grade: formData.class_grade,
            dob: formData.dob || null, gender: formData.gender, blood_group: formData.blood_group, aadhar_no: formData.aadhar_no,
            father_name: formData.father_name, father_occupation: formData.father_occupation,
            mother_name: formData.mother_name, mother_occupation: formData.mother_occupation,
            guardian_name: formData.guardian_name || formData.father_name, guardian_relation: formData.guardian_relation || 'Father', guardian_contact: formData.mobile_1,
            mobile_1: formData.mobile_1, mobile_2: formData.mobile_2,
            permanent_address: `${formData.perm_house}, ${formData.perm_mohalla}, ${formData.perm_post}, ${formData.perm_dist}`,
            temporary_address: `${formData.temp_house}, ${formData.temp_mohalla}, ${formData.temp_post}, ${formData.temp_dist}`,
            fee_total: feeTotal, 
            fee_paid: feePaid,
            admission_date: new Date()
        };

        // 1. Insert Student and GET THE ID BACK
        const { data: newStudent, error: studentError } = await supabase
            .from('students')
            .insert([finalData])
            .select() // This allows us to get the new ID
            .single();

        if (studentError) throw studentError;

        // 2. If an amount was paid, Record it in Transaction History
        if (feePaid > 0) {
            const { error: transError } = await supabase.from('fee_transactions').insert([{
                student_id: newStudent.id,
                amount: feePaid,
                payment_month: 'Admission',
                remarks: 'Initial Admission Payment',
                created_at: new Date()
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

  if (!school) return <div className="p-10 text-center">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-100 py-4 md:py-8 px-2 md:px-4 font-serif text-sm">
      <div className="max-w-4xl mx-auto bg-white shadow-xl p-4 md:p-8 border-2 border-black">
        
        <div className="flex flex-col md:flex-row justify-between items-start mb-6 border-b-2 border-black pb-4 gap-4">
            <div>
                <h1 className="text-2xl md:text-3xl font-extrabold uppercase text-black wrap-break-word">{school.name}</h1>
                <p className="text-gray-600 text-xs md:text-sm">{school.address || "Address: Main Road, City"}</p>
            </div>
            <div className="text-center self-center md:self-auto">
                <div className="border-2 border-black w-24 h-32 bg-gray-50 flex items-center justify-center overflow-hidden relative">
                    {formData.photo_url ? <img src={formData.photo_url} className="w-full h-full object-cover" alt="Student" /> : <span className="text-xs text-gray-400">PHOTO</span>}
                    {uploading && <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-xs">Uploading...</div>}
                </div>
                <input type="file" onChange={handlePhotoUpload} className="w-24 text-xs mt-1" accept="image/*" />
            </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
            <input name="full_name" required onChange={handleChange} className="border border-black p-2 w-full uppercase font-bold text-lg" placeholder="Student Full Name" />
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input 
                    name="aadhar_no" 
                    onChange={handleChange} 
                    className="border-b border-black w-full p-2 outline-none" 
                    placeholder="Aadhar Number (16 Digits)" 
                    maxLength={16}
                    minLength={16}
                />
                <div className="flex items-center gap-2">
                    <label className="font-bold whitespace-nowrap">DOB:</label>
                    <input type="date" name="dob" onChange={handleChange} className="border-b border-black w-full p-2 outline-none" />
                </div>
                <select name="gender" onChange={handleChange} className="border-b border-black w-full p-2 outline-none bg-white">
                    <option>Male</option><option>Female</option>
                </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                <div className="space-y-2">
                    <input name="father_name" required onChange={handleChange} className="border-b border-black w-full p-1 outline-none uppercase" placeholder="Father's Name" />
                    <input name="father_occupation" onChange={handleChange} className="border-b border-black w-full p-1 outline-none" placeholder="Occupation" />
                </div>
                <div className="space-y-2">
                    <input name="mother_name" onChange={handleChange} className="border-b border-black w-full p-1 outline-none uppercase" placeholder="Mother's Name" />
                    <input name="mother_occupation" onChange={handleChange} className="border-b border-black w-full p-1 outline-none" placeholder="Occupation" />
                </div>
            </div>

            <div className="bg-blue-50 p-3 mt-4 flex flex-col md:flex-row gap-4 items-center border border-blue-100">
                <span className="font-bold text-blue-900 w-full md:w-auto">Admission for Class:</span>
                <select name="class_grade" required onChange={handleClassChange} className="border border-black flex-1 p-2 w-full">
                    <option value="">Select Class</option>
                    {classList.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
                </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-gray-50 p-4 border border-gray-300 mt-4">
                <div className="space-y-2">
                    <h3 className="font-bold underline">Permanent Address</h3>
                    <input name="perm_house" onChange={handleChange} className="border-b border-black w-full bg-transparent" placeholder="House No / Street" />
                    <input name="perm_mohalla" onChange={handleChange} className="border-b border-black w-full bg-transparent" placeholder="Mohalla/Ward" />
                    <input name="perm_post" onChange={handleChange} className="border-b border-black w-full bg-transparent" placeholder="Post Office" />
                    <input name="perm_dist" onChange={handleChange} className="border-b border-black w-full bg-transparent" placeholder="District" />
                </div>
                <div className="space-y-2">
                    <div className="flex justify-between">
                        <h3 className="font-bold underline">Temporary Address</h3>
                        <label className="text-xs flex items-center gap-1"><input type="checkbox" onChange={handleCopyAddress} /> Same as Perm.</label>
                    </div>
                    <input name="temp_house" value={formData.temp_house} onChange={handleChange} className="border-b border-black w-full bg-transparent" placeholder="House No" />
                    <input name="temp_mohalla" value={formData.temp_mohalla} onChange={handleChange} className="border-b border-black w-full bg-transparent" placeholder="Mohalla" />
                    <input name="temp_post" value={formData.temp_post} onChange={handleChange} className="border-b border-black w-full bg-transparent" placeholder="Post" />
                    <input name="temp_dist" value={formData.temp_dist} onChange={handleChange} className="border-b border-black w-full bg-transparent" placeholder="District" />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                 <input name="mobile_1" required onChange={handleChange} className="border-b border-black w-full font-bold p-1" placeholder="Primary Mobile (Required)" />
                 <input name="mobile_2" onChange={handleChange} className="border-b border-black w-full p-1" placeholder="Secondary Mobile" />
            </div>

            <div className="bg-yellow-50 border-2 border-yellow-400 p-4 mt-4 flex flex-col md:flex-row gap-4 md:items-center">
                <div className="flex-1 w-full">
                    <label className="text-xs font-bold uppercase text-gray-600 block">Total Yearly Fee</label>
                    <div className="relative">
                        <span className="absolute left-0 top-1 font-bold">₹</span>
                        <input name="total_fee" type="number" value={formData.total_fee} onChange={handleChange} className="pl-4 font-bold text-xl w-full bg-transparent outline-none" />
                    </div>
                </div>
                <div className="hidden md:block h-10 w-px bg-yellow-400"></div>
                <div className="flex-1 w-full">
                    <label className="text-xs font-bold uppercase text-gray-600 block">Paying Now</label>
                    <div className="relative">
                         <span className="absolute left-0 top-1 font-bold text-green-700">₹</span>
                        <input name="taken_fee" type="number" required onChange={handleChange} className="pl-4 font-bold text-xl w-full border-b-2 border-green-500 bg-transparent outline-none text-green-700" placeholder="0" />
                    </div>
                </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4 mt-8">
                <button type="submit" disabled={loading || uploading} className="flex-1 bg-black hover:bg-gray-800 text-white py-3 font-bold uppercase transition disabled:opacity-50">
                    {loading ? 'Submitting...' : 'Confirm Admission'}
                </button>
                <button type="button" onClick={() => navigate('/')} className="px-6 py-3 bg-gray-200 hover:bg-gray-300 font-bold text-gray-700 transition">
                    Cancel
                </button>
            </div>
        </form>
      </div>
    </div>
  );
}
