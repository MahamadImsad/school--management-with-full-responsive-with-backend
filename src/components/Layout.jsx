import { useEffect, useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { LayoutDashboard, Users, Receipt, LogOut, GraduationCap, Menu, X, Camera } from 'lucide-react';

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

      // 1. Upload to Storage
      const { error: uploadError } = await supabase.storage
        .from('school-assets')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // 2. Get Public URL
      const { data: { publicUrl } } = supabase.storage
        .from('school-assets')
        .getPublicUrl(fileName);

      // 3. Update Profile Database
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', profile.id);

      if (updateError) throw updateError;

      // 4. Update Local State
      setProfile({ ...profile, avatar_url: publicUrl });
      alert("Profile photo updated!");

    } catch (error) {
      alert("Error uploading photo: " + error.message);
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
    { label: 'Class Results', path: '/results', icon: GraduationCap }, // <--- ADDED RESULTS LINK
    { label: 'Billing & Fees', path: '/billing', icon: Receipt },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Mobile Top Bar */}
      <div className="md:hidden bg-white p-4 flex justify-between items-center shadow-sm sticky top-0 z-40">
        <div className="flex items-center gap-2">
           <GraduationCap className="text-primary" size={24} />
           <span className="font-bold text-gray-800 truncate max-w-50">{school?.name || "Loading..."}</span>
        </div>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-gray-600">
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Sidebar */}
      <aside className={`
        fixed md:sticky top-0 left-0 h-full w-64 bg-white border-r border-gray-200 z-50 transition-transform duration-300 ease-in-out
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        md:flex flex-col
      `}>
        <div className="p-6 border-b border-gray-100 hidden md:flex items-center gap-3">
          <div className="bg-primary/10 p-2 rounded-lg text-primary">
            <GraduationCap size={24} />
          </div>
          <h1 className="font-bold text-gray-800 text-lg truncate">
            {school?.name || "Loading..."}
          </h1>
        </div>

        <nav className="flex-1 p-4 space-y-1 mt-14 md:mt-0">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                location.pathname === item.path
                  ? 'bg-primary text-white shadow-md'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-primary'
              }`}
            >
              <item.icon size={20} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-100 bg-white">
          <div className="flex items-center gap-3 px-2 mb-4">
            
            {/* ADMIN PHOTO UPLOAD UI */}
            <div className="relative group cursor-pointer shrink-0">
                {profile?.avatar_url ? (
                    <img src={profile.avatar_url} className="w-10 h-10 rounded-full object-cover border border-gray-200" />
                ) : (
                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-primary font-bold">
                        {profile?.full_name?.charAt(0) || "A"}
                    </div>
                )}
                
                {/* Upload Overlay (Visible on Hover) */}
                <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera size={16} className="text-white" />
                </div>
                
                <input 
                    type="file" 
                    onChange={handleAvatarUpload} 
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    disabled={uploading}
                    accept="image/*"
                />
            </div>

            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium text-gray-900 truncate">{profile?.full_name}</p>
              <p className="text-xs text-gray-500">{uploading ? 'Uploading...' : 'Administrator'}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Overlay Background for Mobile */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 transition-all w-full overflow-x-hidden">
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
          <Outlet context={{ school, profile }} />
        </div>
      </main>
    </div>
  );
}