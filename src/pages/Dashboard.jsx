/* cspell:disable */
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { UserPlus, Users, IndianRupee, X, Receipt, LogOut, Edit2, Save, Trash2, Archive, RefreshCcw, Search, Plus, Calendar, ChevronLeft, FileText, Trophy, AlertCircle, Printer, CheckCircle2 } from 'lucide-react'

const MONTHS = [
  'April', 'May', 'June', 'July', 'August', 'September', 
  'October', 'November', 'December', 'January', 'February', 'March'
]

export default function Dashboard() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [loading, setLoading] = useState(true)
  
  // --- USER DATA ---
  const [adminName, setAdminName] = useState('User')
  const [schoolName, setSchoolName] = useState('School Dashboard') 
  const [schoolAddress, setSchoolAddress] = useState('')
  
  // --- DATA ---
  const [allStudents, setAllStudents] = useState([])
  const [allResults, setAllResults] = useState([])
  
  // --- DERIVED UI STATE FROM URL ---
  const selectedClass = searchParams.get('class')
  const isArchiveView = searchParams.get('view') === 'archive'
  const [classSearchTerm, setClassSearchTerm] = useState('')
  
  // --- MODAL STATE ---
  const [viewStudent, setViewStudent] = useState(null) 
  const [modalTab, setModalTab] = useState('info') 
  
  // --- FEE LOGIC ---
  const [paymentAmount, setPaymentAmount] = useState('')
  const [selectedMonth, setSelectedMonth] = useState('')
  const [paymentDate, setPaymentDate] = useState('') 
  const [studentTransactions, setStudentTransactions] = useState([]) 
  const [lastTransaction, setLastTransaction] = useState(null)
  const [isEditingTotal, setIsEditingTotal] = useState(false)
  const [newTotalFee, setNewTotalFee] = useState(0)

  // --- RESULT LOGIC ---
  const [studentResults, setStudentResults] = useState([]) 
  const [showResultForm, setShowResultForm] = useState(false) 
  const [currentResultId, setCurrentResultId] = useState(null) 
  const [examName, setExamName] = useState('')
  const [passMark, setPassMark] = useState(33) 
  const [subjects, setSubjects] = useState([]) 

  // 1. FETCH DATA
  const fetchInitialData = useCallback(async () => {
    try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
            const { data } = await supabase
                .from('profiles') 
                .select('full_name, schools(name, address)') 
                .eq('id', user.id)
                .maybeSingle()
            
            if (data) {
                setAdminName(data.full_name)
                setSchoolName(data.schools?.name || 'My School System') 
                setSchoolAddress(data.schools?.address || '')
            }
        }
        const { data: studentData } = await supabase.from('students').select('*').order('full_name')
        setAllStudents(studentData || [])
        const { data: resultsData } = await supabase.from('exam_results').select('*')
        setAllResults(resultsData || [])
    } catch (error) { console.error(error) } 
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchInitialData() }, [fetchInitialData])

  // --- NAVIGATION HANDLERS ---
  const handleSelectClass = (clsName) => { setSearchParams({ class: clsName }) }
  const handleSelectArchive = () => { setSearchParams({ view: 'archive' }) }

  // 2. OPEN STUDENT DETAILS
  const handleOpenStudent = async (student) => {
      setViewStudent(student)
      setModalTab('info') 
      setNewTotalFee(student.fee_total)
      setIsEditingTotal(false)
      setPaymentAmount('')
      setSelectedMonth('')
      setPaymentDate(new Date().toISOString().split('T')[0]) 
      setLastTransaction(null)
      
      const { data: transData } = await supabase
        .from('fee_transactions')
        .select('*')
        .eq('student_id', student.id)
        .order('created_at', { ascending: false })
      setStudentTransactions(transData || [])

      const history = allResults.filter(r => r.student_id === student.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setStudentResults(history);
      setShowResultForm(false);
  }

  const handleLogout = async () => { await supabase.auth.signOut(); navigate('/login') }

  // --- FEE ACTIONS ---
  const handleUpdateTotalFee = async () => {
      const updatedTotal = parseFloat(newTotalFee) || 0
      const { error } = await supabase.from('students').update({ fee_total: updatedTotal }).eq('id', viewStudent.id)
      if(error) alert("Error updating total fee")
      else {
          setViewStudent(prev => ({ ...prev, fee_total: updatedTotal }))
          setIsEditingTotal(false)
          setAllStudents(prev => prev.map(s => s.id === viewStudent.id ? { ...s, fee_total: updatedTotal } : s))
      }
  }

  const handleAddPayment = async (e) => {
    e.preventDefault()
    if (!paymentAmount || !selectedMonth || !paymentDate) return alert("Please select details")
    const amountNum = parseFloat(paymentAmount)
    const newPaid = Number(viewStudent.fee_paid || 0) + amountNum
    await supabase.from('students').update({ fee_paid: newPaid }).eq('id', viewStudent.id)
    const { data: transaction } = await supabase.from('fee_transactions').insert([{
        student_id: viewStudent.id, amount: amountNum, payment_month: selectedMonth, 
        remarks: `Tuition Fee for ${selectedMonth}`,
        created_at: paymentDate 
    }]).select().single()
    setLastTransaction(transaction) 
    alert("Payment Successful!")
    setStudentTransactions([transaction, ...studentTransactions])
    setViewStudent(prev => ({ ...prev, fee_paid: newPaid }))
    setAllStudents(prev => prev.map(s => s.id === viewStudent.id ? { ...s, fee_paid: newPaid } : s))
    setPaymentAmount('')
  }

  // --- ARCHIVE LOGIC ---
  const handleArchiveStudent = async (e, id, name) => {
    e.stopPropagation(); 
    if(!window.confirm(`Move ${name} to Archive?`)) return;
    const today = new Date().toISOString().split('T')[0];
    const { error } = await supabase.from('students').update({ status: 'left', left_date: today }).eq('id', id);
    if(error) alert("Error"); else fetchInitialData();
  }

  const handleRestoreStudent = async (e, id, name) => {
    e.stopPropagation();
    if(!window.confirm(`Restore ${name}?`)) return;
    const { error } = await supabase.from('students').update({ status: 'active', left_date: null }).eq('id', id);
    if(error) alert("Error"); else fetchInitialData();
  }

  // --- DYNAMIC RESULT FUNCTIONS ---
  const handleNewResult = () => {
      setExamName('');
      setPassMark(33);
      setSubjects([{ name: 'Mathematics', obtained: '', total: 100 }]); 
      setCurrentResultId(null);
      setShowResultForm(true);
  }

  const handleEditResult = (result) => {
      setExamName(result.exam_name);
      setPassMark(result.result_data.pass_marks || 33);
      setSubjects(result.result_data.subjects || []);
      setCurrentResultId(result.id);
      setShowResultForm(true);
  }

  const handleDeleteResult = async (id) => {
      if(!window.confirm("Delete this exam record?")) return;
      await supabase.from('exam_results').delete().eq('id', id);
      const updatedList = studentResults.filter(r => r.id !== id);
      setStudentResults(updatedList);
      setAllResults(prev => prev.filter(r => r.id !== id));
  }

  const handleAddSubject = () => { setSubjects([...subjects, { name: '', obtained: '', total: 100 }]) }
  const handleSubjectChange = (index, field, value) => {
    const newSubjects = [...subjects]; newSubjects[index][field] = value; setSubjects(newSubjects);
  }
  const handleRemoveSubject = (index) => { setSubjects(subjects.filter((_, i) => i !== index)) }

  const handleSaveResult = async (e) => {
    e.preventDefault()
    const resultData = { subjects: subjects, pass_marks: passMark }
    const payload = { student_id: viewStudent.id, exam_name: examName, result_data: resultData };
    let error;
    if(currentResultId) {
        const { error: err } = await supabase.from('exam_results').update(payload).eq('id', currentResultId);
        error = err;
    } else {
        const { error: err } = await supabase.from('exam_results').insert([payload]).select();
        error = err;
    }
    if (error) alert("Error saving: " + error.message)
    else {
        alert("Result Saved!"); setShowResultForm(false);
        const { data } = await supabase.from('exam_results').select('*');
        setAllResults(data || []);
        setStudentResults(data.filter(r => r.student_id === viewStudent.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
    }
  }

  // --- RESULT CALCULATIONS (Now used in JSX) ---
  const grandTotal = subjects.reduce((sum, s) => sum + (parseFloat(s.total) || 0), 0)
  const totalObtained = subjects.reduce((sum, s) => sum + (parseFloat(s.obtained) || 0), 0)
  const percentage = grandTotal > 0 ? ((totalObtained / grandTotal) * 100).toFixed(1) : 0
  const isFail = subjects.some(s => (parseFloat(s.obtained) || 0) < passMark)
  const resultStatus = subjects.length === 0 ? "Pending" : isFail ? "FAIL" : "PASS"

  const printReceipt = () => {
    const content = document.getElementById('receipt-area').innerHTML;
    const win = window.open('', '', 'height=600,width=800');
    win.document.write(`<html><head><title>Receipt</title><style>body{font-family:sans-serif;padding:40px;text-align:center}.receipt-box{border:2px solid #000;padding:30px;max-width:600px;margin:0 auto}table{width:100%;margin-top:20px;border-collapse:collapse;text-align:left}th,td{padding:8px;border-bottom:1px solid #ddd}.total{font-weight:bold;border-top:2px solid #000}</style></head><body>${content}</body></html>`);
    win.document.close(); win.print();
  }

  const getAvatar = (name) => `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&color=fff`
  const classList = Array.from({ length: 10 }, (_, i) => `Class ${i + 1}`)
  const activeStudents = allStudents.filter(s => s.status !== 'left')
  const leftStudents = allStudents.filter(s => s.status === 'left')
  
  const currentViewList = (isArchiveView 
    ? leftStudents 
    : (selectedClass ? activeStudents.filter(s => s.class_grade === selectedClass) : [])
  ).filter(s => s.full_name.toLowerCase().includes(classSearchTerm.toLowerCase()))
  
  const totalEarnings = allStudents.reduce((sum, student) => sum + (Number(student.fee_paid) || 0), 0)
  const remainingFee = viewStudent ? (viewStudent.fee_total || 0) - (viewStudent.fee_paid || 0) : 0

  return (
    <div className="min-h-screen w-full relative bg-slate-50 font-sans text-slate-800 overflow-x-hidden">
      
      {/* Background */}
      <div className="fixed inset-0 z-0 h-full w-full bg-white bg-[linear-gradient(to_right,#f0f0f0_1px,transparent_1px),linear-gradient(to_bottom,#f0f0f0_1px,transparent_1px)] bg-size-[6rem_4rem]">
        <div className="absolute bottom-0 left-0 right-0 top-0 bg-[radial-gradient(circle_800px_at_100%_200px,#d5c5ff,transparent)] opacity-40"></div>
      </div>

      {/* HEADER */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-white/50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                    <Users size={20} />
                </div>
                <div>
                    <h1 className="text-lg md:text-xl font-extrabold text-slate-900 uppercase">{schoolName}</h1>
                    <p className="text-xs text-slate-500 font-bold uppercase tracking-wide">Admin: <span className="text-indigo-600">{adminName}</span></p>
                </div>
            </div>
            
            <div className="flex gap-2 md:gap-3 w-full md:w-auto justify-center">
                <button onClick={() => navigate('/admission')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-bold shadow-lg shadow-indigo-500/20 transition flex gap-2 items-center text-sm">
                    <UserPlus size={18} /> Admission
                </button>
                <button onClick={handleLogout} className="text-red-500 hover:bg-red-50 px-4 py-2 rounded-lg font-bold transition flex gap-2 items-center text-sm">
                    <LogOut size={18} /> Logout
                </button>
            </div>
        </div>
      </header>

      {/* CONTENT */}
      <div className="max-w-7xl mx-auto p-4 md:p-6 relative z-10">
        {loading ? (
            <div className="flex justify-center py-20"><span className="animate-spin text-4xl">🌀</span></div>
        ) : (
            <>
                {!selectedClass && !isArchiveView && (
                    <div className="space-y-8 animate-in fade-in zoom-in-95 duration-300">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex justify-between items-center">
                                <div><p className="text-xs font-bold text-slate-400 uppercase">Total Students</p><h3 className="text-3xl font-extrabold text-slate-800">{activeStudents.length}</h3></div>
                                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><Users /></div>
                            </div>
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex justify-between items-center">
                                <div><p className="text-xs font-bold text-slate-400 uppercase">Revenue</p><h3 className="text-3xl font-extrabold text-slate-800">₹{totalEarnings.toLocaleString('en-IN')}</h3></div>
                                <div className="p-3 bg-green-50 text-green-600 rounded-xl"><IndianRupee /></div>
                            </div>
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Select Class</h2>
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
                                {classList.map((cls) => {
                                    const count = activeStudents.filter(s => s.class_grade === cls).length
                                    return (
                                        <div key={cls} onClick={() => handleSelectClass(cls)} 
                                            className="group bg-white hover:bg-indigo-600 hover:text-white p-6 rounded-xl border border-slate-200 shadow-sm cursor-pointer transition-all duration-200 text-center">
                                            <h3 className="text-xl font-extrabold">{cls}</h3>
                                            <p className="text-xs font-medium text-slate-400 group-hover:text-indigo-200 mt-1">{count} Students</p>
                                        </div>
                                    )
                                })}
                                <div onClick={handleSelectArchive} 
                                    className="group bg-slate-100 hover:bg-red-500 hover:text-white p-6 rounded-xl border border-slate-200 shadow-sm cursor-pointer transition-all duration-200 text-center">
                                    <div className="flex justify-center mb-2"><Archive size={28} /></div>
                                    <h3 className="text-xl font-extrabold">Archive</h3>
                                    <p className="text-xs font-medium text-slate-500 group-hover:text-red-100 mt-1">{leftStudents.length} Left</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {(selectedClass || isArchiveView) && (
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                            <h2 className={`text-2xl font-bold ${isArchiveView ? 'text-red-600' : 'text-slate-900'}`}>
                                {isArchiveView ? 'Archived Students' : selectedClass}
                            </h2>
                            <div className="relative w-full md:w-64">
                                <span className="absolute left-3 top-2.5 text-slate-400"><Search size={18}/></span>
                                <input 
                                    type="text" 
                                    placeholder="Search student..." 
                                    value={classSearchTerm}
                                    onChange={(e) => setClassSearchTerm(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200">
                                    <tr>
                                        <th className="p-3 md:px-6 md:py-4 font-bold text-slate-500 text-xs uppercase w-1/3">Student</th>
                                        <th className="p-3 md:px-6 md:py-4 font-bold text-slate-500 text-xs uppercase w-1/3">Fee Status</th>
                                        <th className="p-3 md:px-6 md:py-4 text-right font-bold text-slate-500 text-xs uppercase w-auto">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {currentViewList.length === 0 ? (
                                        <tr><td colSpan="3" className="p-8 text-center text-slate-400">No students found.</td></tr>
                                    ) : (
                                        currentViewList.map((s) => {
                                            const paid = s.fee_paid || 0;
                                            const total = s.fee_total || 0;
                                            const due = total - paid;
                                            return (
                                                <tr key={s.id} onClick={() => handleOpenStudent(s)} className="hover:bg-slate-50 cursor-pointer group">
                                                    <td className="p-3 md:px-6 md:py-4">
                                                        <div className="flex items-center gap-2 md:gap-3">
                                                            <img src={s.photo_url || getAvatar(s.full_name)} className="w-8 h-8 md:w-10 md:h-10 rounded-full border bg-gray-100 object-cover shrink-0" />
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-slate-900 truncate max-w-25 md:max-w-none">{s.full_name}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-3 md:px-6 md:py-4">
                                                        <div className="flex flex-col gap-1">
                                                            <div className="flex items-center gap-1 md:gap-2">
                                                                <span className="text-[10px] md:text-xs font-bold text-green-600 uppercase">Paid:</span>
                                                                <span className="text-xs md:text-sm font-bold text-slate-700">₹{paid}</span>
                                                            </div>
                                                            <div className="flex items-center gap-1 md:gap-2">
                                                                <span className="text-[10px] md:text-xs font-bold text-red-500 uppercase">Due:</span>
                                                                <span className={`text-xs md:text-sm font-bold ${due > 0 ? 'text-red-600' : 'text-slate-400'}`}>₹{due}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-3 md:px-6 md:py-4 text-right whitespace-nowrap">
                                                        {isArchiveView ? (
                                                            <button onClick={(e) => handleRestoreStudent(e, s.id, s.full_name)} className="text-slate-400 hover:text-green-600 hover:bg-green-50 p-2 rounded-lg transition"><RefreshCcw size={20} /></button>
                                                        ) : (
                                                            <button onClick={(e) => handleArchiveStudent(e, s.id, s.full_name)} className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition"><Trash2 size={20} /></button>
                                                        )}
                                                    </td>
                                                </tr>
                                            )
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </>
        )}
      </div>

      {/* STUDENT DETAIL MODAL */}
      {viewStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 md:p-4">
            <div className="bg-white w-full max-w-5xl h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="bg-white border-b p-4 md:p-6 flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <img src={viewStudent.photo_url || getAvatar(viewStudent.full_name)} className="w-12 h-12 md:w-16 md:h-16 rounded-full border-4 border-slate-50 object-cover shadow-sm" />
                        <div><h2 className="text-lg md:text-2xl font-bold text-slate-900">{viewStudent.full_name}</h2><p className="text-xs md:text-sm text-slate-500 font-medium">{viewStudent.class_grade} • Student</p></div>
                    </div>
                    <button onClick={() => setViewStudent(null)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition"><X size={24}/></button>
                </div>

                <div className="flex border-b bg-slate-50/50">
                    {['info', 'fees', 'results'].map(tab => (
                        <button key={tab} onClick={() => setModalTab(tab)} 
                            className={`flex-1 py-3 md:py-4 text-xs md:text-sm font-bold tracking-wide uppercase border-b-2 transition-colors ${modalTab === tab ? 'border-indigo-600 text-indigo-600 bg-white' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                            {tab}
                        </button>
                    ))}
                </div>

                <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50/30">
                    {modalTab === 'info' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
                                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b pb-2">Personal</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div><p className="text-xs text-slate-500">Gender</p><p className="font-semibold">{viewStudent.gender}</p></div>
                                    <div><p className="text-xs text-slate-500">DOB</p><p className="font-semibold">{viewStudent.dob}</p></div>
                                    <div><p className="text-xs text-slate-500">Aadhar</p><p className="font-semibold">{viewStudent.aadhar_no || '-'}</p></div>
                                    <div><p className="text-xs text-slate-500">Mobile</p><p className="font-semibold">{viewStudent.mobile_1}</p></div>
                                </div>
                            </div>
                            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
                                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b pb-2">Parents & Address</h3>
                                <div className="space-y-3">
                                    <div className="flex justify-between border-b border-dashed pb-2"><span className="text-slate-500 text-sm">Father</span><span className="font-semibold">{viewStudent.father_name}</span></div>
                                    <div className="flex justify-between border-b border-dashed pb-2"><span className="text-slate-500 text-sm">Mother</span><span className="font-semibold">{viewStudent.mother_name}</span></div>
                                    <div><p className="text-xs text-slate-500 mb-1">Address</p><p className="text-sm font-medium text-slate-700">{viewStudent.permanent_address}</p></div>
                                </div>
                            </div>
                        </div>
                    )}

                    {modalTab === 'fees' && (
                        <div className="space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="bg-indigo-600 text-white p-6 rounded-2xl shadow-lg relative overflow-hidden">
                                    <div className="flex justify-between items-start">
                                        <p className="text-indigo-100 text-xs font-bold uppercase tracking-widest">Total Fee</p>
                                        <button onClick={() => setIsEditingTotal(!isEditingTotal)} className="bg-white/20 p-2 rounded-full hover:bg-white/30 transition">
                                            {isEditingTotal ? <X size={16}/> : <Edit2 size={16}/>}
                                        </button>
                                    </div>
                                    {isEditingTotal ? (
                                        <div className="mt-2 flex gap-2">
                                            <input type="number" value={newTotalFee} onChange={(e) => setNewTotalFee(e.target.value)} className="w-full text-slate-900 px-2 py-1 rounded font-bold outline-none" />
                                            <button onClick={handleUpdateTotalFee} className="bg-green-400 text-green-900 p-2 rounded"><Save size={18}/></button>
                                        </div>
                                    ) : (
                                        <h3 className="text-3xl font-extrabold mt-2">₹{viewStudent.fee_total}</h3>
                                    )}
                                </div>
                                <div className="bg-white p-6 rounded-2xl border border-slate-200">
                                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Paid Amount</p>
                                    <h3 className="text-3xl font-extrabold text-green-600 mt-2">₹{viewStudent.fee_paid}</h3>
                                </div>
                                <div className="bg-white p-6 rounded-2xl border border-slate-200">
                                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Remaining Due</p>
                                    <h3 className={`text-3xl font-extrabold mt-2 ${remainingFee > 0 ? 'text-red-500' : 'text-slate-400'}`}>₹{remainingFee}</h3>
                                </div>
                            </div>

                            {/* ADD PAYMENT FORM */}
                            <form onSubmit={handleAddPayment} className="bg-white p-6 rounded-xl border border-indigo-100 shadow-md grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                                <div><label className="text-xs font-bold text-slate-500 uppercase">Amount</label><input type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} className="w-full mt-1 p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="e.g. 5000" /></div>
                                <div><label className="text-xs font-bold text-slate-500 uppercase">Month</label><select value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="w-full mt-1 p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"><option value="">Select Month</option>{MONTHS.map(m => <option key={m} value={m}>{m}</option>)}</select></div>
                                <div><label className="text-xs font-bold text-slate-500 uppercase">Date</label><input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="w-full mt-1 p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" /></div>
                                <button type="submit" className="bg-indigo-600 text-white font-bold py-2 rounded-lg hover:bg-indigo-700 transition">Add Payment</button>
                            </form>

                            {/* RECEIPT AREA FOR PRINTING (Hidden but used by printReceipt) */}
                            {lastTransaction && (
                              <div className="bg-green-50 p-4 rounded-lg flex justify-between items-center border border-green-100">
                                <div><p className="text-green-800 font-bold">Latest Receipt Generated!</p><p className="text-xs text-green-600">Month: {lastTransaction.payment_month}</p></div>
                                <button onClick={printReceipt} className="bg-white text-green-700 px-4 py-2 rounded-lg border border-green-200 font-bold flex gap-2 items-center hover:bg-green-100"><Printer size={18}/> Print Receipt</button>
                                <div id="receipt-area" className="hidden">
                                  <div className="receipt-box">
                                    <h2>{schoolName}</h2>
                                    <p>{schoolAddress}</p>
                                    <hr/>
                                    <h3>FEE RECEIPT</h3>
                                    <table>
                                      <tbody>
                                        <tr><td>Student:</td><td>{viewStudent.full_name}</td></tr>
                                        <tr><td>Class:</td><td>{viewStudent.class_grade}</td></tr>
                                        <tr><td>Month:</td><td>{lastTransaction.payment_month}</td></tr>
                                        <tr><td>Amount:</td><td>₹{lastTransaction.amount}</td></tr>
                                        <tr><td>Date:</td><td>{new Date(lastTransaction.created_at).toLocaleDateString()}</td></tr>
                                      </tbody>
                                    </table>
                                    <p className="total">Remaining Balance: ₹{remainingFee}</p>
                                    <p style={{marginTop:'40px', fontSize:'12px'}}>Signature / Stamp</p>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* TRANSACTIONS TABLE */}
                            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                                <h4 className="p-4 bg-slate-50 font-bold text-slate-700 border-b">Payment History</h4>
                                <table className="w-full text-sm">
                                    <thead className="bg-slate-50 border-b"><tr className="text-left text-slate-400 text-xs uppercase"><th className="p-4">Date</th><th className="p-4">Month</th><th className="p-4 text-right">Amount</th></tr></thead>
                                    <tbody className="divide-y">
                                        {studentTransactions.map(t => (
                                            <tr key={t.id} className="hover:bg-slate-50">
                                                <td className="p-4 font-medium text-slate-600">{new Date(t.created_at).toLocaleDateString()}</td>
                                                <td className="p-4 font-bold text-slate-800">{t.payment_month}</td>
                                                <td className="p-4 text-right font-black text-indigo-600">₹{t.amount}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {modalTab === 'results' && (
                        <div className="space-y-6">
                            {!showResultForm ? (
                                <>
                                    <div className="flex justify-between items-center">
                                        <h3 className="text-lg font-bold text-slate-800">Exam Records</h3>
                                        <button onClick={handleNewResult} className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold flex gap-2 items-center text-sm shadow-md hover:bg-indigo-700 transition">
                                            <Plus size={18} /> New Result
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {studentResults.length === 0 ? <p className="text-slate-400 col-span-2 py-10 text-center">No exam results recorded for this student.</p> : studentResults.map(res => (
                                            <div key={res.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm relative group">
                                                <div className="flex justify-between mb-4">
                                                    <div><h4 className="font-extrabold text-slate-900">{res.exam_name}</h4><p className="text-xs text-slate-400">{new Date(res.created_at).toLocaleDateString()}</p></div>
                                                    <div className="flex gap-1">
                                                        <button onClick={() => handleEditResult(res)} className="p-2 text-slate-400 hover:text-indigo-600"><Edit2 size={16}/></button>
                                                        <button onClick={() => handleDeleteResult(res.id)} className="p-2 text-slate-400 hover:text-red-600"><Trash2 size={16}/></button>
                                                    </div>
                                                </div>
                                                <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg">
                                                  <span className="text-xs font-bold text-slate-500">SCORE:</span>
                                                  <span className="text-lg font-black text-indigo-600">{res.result_data.subjects.reduce((sum, s) => sum + (parseFloat(s.obtained) || 0), 0)} / {res.result_data.subjects.reduce((sum, s) => sum + (parseFloat(s.total) || 0), 0)}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <form onSubmit={handleSaveResult} className="bg-white p-6 rounded-2xl border-2 border-indigo-100 shadow-xl space-y-6 animate-in slide-in-from-bottom-4">
                                    <div className="flex justify-between items-center border-b pb-4">
                                        <h3 className="text-xl font-extrabold text-indigo-600">{currentResultId ? 'Edit Exam Record' : 'Create New Exam'}</h3>
                                        {/* FIX: USING percentage and resultStatus variables here to fix ESLint errors */}
                                        <div className="flex gap-4">
                                          <div className="text-right">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Live Status</p>
                                            <p className={`text-sm font-black ${resultStatus === 'PASS' ? 'text-green-600' : 'text-red-600'}`}>
                                              {resultStatus} ({percentage}%)
                                            </p>
                                          </div>
                                          <button type="button" onClick={() => setShowResultForm(false)} className="p-2 bg-slate-100 rounded-full hover:bg-slate-200"><X size={20}/></button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div><label className="text-xs font-bold text-slate-500 uppercase">Exam Name</label><input type="text" value={examName} onChange={(e) => setExamName(e.target.value)} required className="w-full mt-1 p-3 border-2 border-slate-100 rounded-xl focus:border-indigo-500 outline-none" placeholder="e.g. Final Term 2024" /></div>
                                        <div><label className="text-xs font-bold text-slate-500 uppercase">Pass Mark (Per Subject)</label><input type="number" value={passMark} onChange={(e) => setPassMark(e.target.value)} required className="w-full mt-1 p-3 border-2 border-slate-100 rounded-xl focus:border-indigo-500 outline-none" /></div>
                                    </div>
                                    <div className="space-y-3">
                                        <div className="flex justify-between items-center"><label className="text-xs font-bold text-slate-500 uppercase">Subjects & Scores</label><button type="button" onClick={handleAddSubject} className="text-indigo-600 text-xs font-bold flex items-center gap-1 bg-indigo-50 px-3 py-1 rounded-full hover:bg-indigo-100 transition"><Plus size={14}/> Add Subject</button></div>
                                        <div className="space-y-3 max-h-75 overflow-y-auto pr-2">
                                            {subjects.map((sub, idx) => (
                                                <div key={idx} className="flex gap-3 items-center bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                    <input type="text" placeholder="Subject Name" value={sub.name} onChange={(e) => handleSubjectChange(idx, 'name', e.target.value)} className="flex-1 p-2 bg-white border rounded-lg text-sm outline-none" />
                                                    <input type="number" placeholder="Obt" value={sub.obtained} onChange={(e) => handleSubjectChange(idx, 'obtained', e.target.value)} className="w-20 p-2 bg-white border rounded-lg text-sm text-center outline-none" />
                                                    <span className="text-slate-400">/</span>
                                                    <input type="number" placeholder="Total" value={sub.total} onChange={(e) => handleSubjectChange(idx, 'total', e.target.value)} className="w-20 p-2 bg-white border rounded-lg text-sm text-center outline-none" />
                                                    <button type="button" onClick={() => handleRemoveSubject(idx)} className="text-red-400 hover:text-red-600 p-1"><X size={18}/></button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex gap-3 pt-4 border-t">
                                        <button type="submit" className="flex-1 bg-indigo-600 text-white font-bold py-3 rounded-xl hover:bg-indigo-700 transition flex justify-center items-center gap-2"><Save size={18}/> {currentResultId ? 'Update Result' : 'Save Result'}</button>
                                    </div>
                                </form>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
      )}
    </div>
  )
}