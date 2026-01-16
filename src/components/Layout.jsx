import { useEffect, useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Settings } from 'lucide-react'; 
import { LayoutDashboard, Receipt, LogOut, GraduationCap, Menu, X, Camera, ChevronRight } from 'lucide-react';

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [profile, setProfile] = useState(null);
  const [school, setSchool] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    async function getProfileData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select(`*, schools(*)`)
          .eq('id', user.id)
          .maybeSingle();
        
        if (data) {
          setProfile(data);
          setSchool(data.schools);
        }
      }
    }
    getProfileData();
  }, []);

  // --- ADMIN PHOTO UPLOAD LOGIC ---
  const handleAvatarUpload = async (event) => {
    try {
      setUploading(true);
      const file = event.target.files[0];
      if (!file) return;

      const fileExt = file.name.split('.').pop();
      const fileName = `${profile.id}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage.from('school-assets').upload(fileName, file);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('school-assets').getPublicUrl(fileName);

      const { error: updateError } = await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', profile.id);
      if (updateError) throw updateError;

      setProfile({ ...profile, avatar_url: publicUrl });
      alert("Profile photo updated!");

    } catch (error) {
      alert("Error: " + error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const navItems = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard },
    { label: 'Class Results', path: '/results', icon: GraduationCap },
    { label: 'Billing & Fees', path: '/billing', icon: Receipt },
    { label: 'School Settings', path: '/settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans text-slate-900">
      
      {/* --- MOBILE HEADER --- */}
      <div className="md:hidden bg-white/80 backdrop-blur-md p-4 flex justify-between items-center shadow-sm sticky top-0 z-40 border-b border-slate-200">
        <div className="flex items-center gap-2 text-indigo-700">
           <div className="bg-indigo-600 p-1.5 rounded-lg text-white">
             <GraduationCap size={20} />
           </div>
           <span className="font-bold text-slate-800 truncate">{school?.name || "Loading..."}</span>
        </div>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition">
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* --- SIDEBAR --- */}
      <aside className={`
        fixed md:sticky top-0 left-0 h-screen w-72 bg-white border-r border-slate-200 z-50 shadow-[4px_0_24px_rgba(0,0,0,0.02)]
        transition-transform duration-300 ease-in-out flex flex-col
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        
        {/* 1. School Brand (Logo) */}
        <div className="p-6 hidden md:flex items-center gap-3">
          {/* Updated class below based on warning */}
          <div className="h-10 w-10 bg-linear-to-br from-indigo-600 to-indigo-700 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
            <GraduationCap size={20} />
          </div>
          <div className="overflow-hidden">
            <h1 className="font-extrabold text-slate-800 text-lg leading-tight truncate">{school?.name || "School"}</h1>
            <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider">Management</p>
          </div>
        </div>

        {/* 2. MODERN PROFILE CARD */}
        <div className="px-4 pb-6">
          <div className="relative overflow-hidden bg-slate-50 p-4 rounded-2xl border border-slate-100 shadow-sm group">
            <div className="flex items-center gap-3 relative z-10">
              {/* Avatar */}
              <div className="relative cursor-pointer shrink-0">
                  {profile?.avatar_url ? (
                      <img src={profile.avatar_url} className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-md" />
                  ) : (
                      <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-lg border-2 border-white shadow-md">
                          {profile?.full_name?.charAt(0) || "A"}
                      </div>
                  )}
                  {/* Upload Icon */}
                  <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera size={16} className="text-white drop-shadow-md" />
                  </div>
                  <input type="file" onChange={handleAvatarUpload} className="absolute inset-0 opacity-0 cursor-pointer" disabled={uploading} accept="image/*" />
              </div>

              {/* Text */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800 truncate">{profile?.full_name}</p>
                <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                    <p className="text-xs text-slate-500 font-medium">{uploading ? 'Uploading...' : 'Administrator'}</p>
                </div>
              </div>
            </div>
            {/* Decoration */}
            <div className="absolute -right-4 -top-4 w-16 h-16 bg-indigo-50 rounded-full opacity-50 z-0"></div>
          </div>
        </div>

        {/* 3. Navigation Links */}
        <nav className="flex-1 px-4 space-y-2 overflow-y-auto custom-scrollbar">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-widest px-4 mb-2 mt-2">Menu</div>
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`group flex items-center justify-between px-4 py-3.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 translate-x-1'
                    : 'text-slate-500 hover:bg-white hover:text-indigo-600 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center gap-3">
                    <item.icon size={20} className={isActive ? 'text-indigo-100' : 'text-slate-400 group-hover:text-indigo-500'} />
                    {item.label}
                </div>
                {isActive && <ChevronRight size={16} className="text-indigo-200" />}
              </Link>
            )
          })}
        </nav>

        {/* 4. Footer / Logout */}
        <div className="p-4 bg-white border-t border-slate-100">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all duration-200 group"
          >
            <LogOut size={18} className="group-hover:-translate-x-1 transition-transform" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 md:hidden animate-in fade-in"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* --- MAIN CONTENT AREA --- */}
      <main className="flex-1 w-full overflow-x-hidden relative">
        {/* Updated class below based on warning */}
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] bg-size-[16px_16px] opacity-50 pointer-events-none"></div>
        <div className="relative p-4 md:p-8 max-w-7xl mx-auto min-h-[calc(100vh-4rem)]">
          <Outlet context={{ school, profile }} />
        </div>
      </main>

    </div>
  );
}
