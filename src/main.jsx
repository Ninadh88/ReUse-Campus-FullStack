import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useNavigate, useLocation } from "react-router-dom";
import {
  Search, Plus, BookOpen, Calculator, Laptop, Armchair, Shirt, Package,
  Heart, ArrowLeftRight, HandHeart, Clock3, LayoutDashboard, ShoppingBag,
  UserRound, SlidersHorizontal, X, MapPin, Check, ChevronDown, Sparkles,
  Bell, Menu, Leaf, ArrowUpRight, CalendarDays, CircleCheck, MessageCircle, LogOut,
  LockKeyhole, Mail, User, RefreshCw, Phone, Handshake, Flag, Bookmark, Trash2,
  Pencil, Settings,
  FileText, Users, CircleHelp, Info, ChevronRight
} from "lucide-react";

import "./styles.css";
const API = "https://reuse-campus-api.onrender.com";
const categories = ["All items", "Books", "Electronics", "Stationery", "Hostel essentials"];
const modes = ["All ways to reuse", "Sell", "Exchange", "Donate", "Borrow"];
const modeToApi = (s) => ({Sell:"SELL",Exchange:"EXCHANGE",Donate:"DONATE",Borrow:"BORROW"})[s] || s;
const modeFromApi = (s) => ({SELL:"Sell",EXCHANGE:"Exchange",DONATE:"Donate",BORROW:"Borrow"})[s] || s;
const conditionToApi = (s) => ({"Like new":"LIKE_NEW",Good:"GOOD",Used:"USED","Needs repair":"NEEDS_REPAIR"})[s] || "GOOD";
const conditionFromApi = (s) => ({"LIKE_NEW":"Like new",GOOD:"Good",USED:"Used",NEEDS_REPAIR:"Needs repair"})[s] || s;
const money = (n) => n > 0 ? `₹${Number(n).toLocaleString("en-IN")}` : "Free";
const emojiFor = (item) => item.emoji || (item.category === "Books" ? "📚" : item.category === "Electronics" ? "🔌" : item.category === "Stationery" ? "✏️" : "📦");
const toneFor = (id) => ["lavender","mint","peach","cream","blue","rose"][String(id || "1").charCodeAt(0) % 6];
const initials = (name="Student") => name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
const relativeDate = (date) => { const d = Math.max(0, Date.now()-new Date(date).getTime()); const h=Math.floor(d/3600000); return h<1?"Just now":h<24?`${h} hours ago`:h<48?"Yesterday":`${Math.floor(h/24)} days ago`; };
async function api(path, {token, ...options}={}) {
  const headers = {...(options.body instanceof FormData ? {} : {"Content-Type":"application/json"}), ...(token ? {Authorization:`Bearer ${token}`} : {}), ...options.headers};
  const response = await fetch(`${API}${path}`, {...options, headers});
  const data = response.status === 204 ? {} : await response.json().catch(()=>({error:"Unexpected server response."}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}





function normalizeItem(raw) {
  return {
    ...raw,
    mode: modeFromApi(raw.mode),
    condition: conditionFromApi(raw.condition),
    owner: raw.owner?.name || "Student",
    ownerId: raw.owner?.id || raw.ownerId || "",
    ownerPhone: raw.owner?.phone || "",
    initials: initials(raw.owner?.name),
    posted: relativeDate(raw.createdAt),
    tone: toneFor(raw.id),
    emoji: emojiFor(raw),
    location: raw.location || "SRM AP Campus",
    status: raw.status === "AVAILABLE" ? "Available" : raw.status,
    price: Number(raw.price || 0),
    imageUrls: raw.imageUrls?.length
      ? raw.imageUrls
      : raw.imageUrl
        ? [raw.imageUrl]
        : []
  };
}

function normalizeRequest(r) {
  return {id:r.id,itemId:r.itemId,itemTitle:r.item?.title || "Item",requestType:modeFromApi(r.type),status:r.status[0]+r.status.slice(1).toLowerCase(),owner:r.owner?.name || "Student",requester:r.requester?.name || "Student",date:new Date(r.createdAt).toLocaleDateString("en-IN"),isMine:r.requesterId === r.requester?.id};
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [token,setToken] = useState(()=>localStorage.getItem("reuse-token") || "");
  const [user,setUser] = useState(()=>{try{return JSON.parse(localStorage.getItem("reuse-user"))}catch{return null}});
  const [authMode,setAuthMode] = useState("login");
  const [profileSetupOpen, setProfileSetupOpen] = useState(false);
  const [items,setItems] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [savedSearches, setSavedSearches] = useState([]);
  const [adminDashboard, setAdminDashboard] = useState(null);
  const [platformSettings, setPlatformSettings] = useState(null);
  const [platformSettingsLoading, setPlatformSettingsLoading] = useState(false);
  const [platformSettingsSaving, setPlatformSettingsSaving] = useState(false);
  const [platformSettingsError, setPlatformSettingsError] = useState("");
  const [adminDashboardLoading, setAdminDashboardLoading] = useState(false);
  const [adminDashboardError, setAdminDashboardError] = useState("");
  const [saveSearchModal, setSaveSearchModal] = useState(false);
  const [editingSearch, setEditingSearch] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const notificationWrapRef = useRef(null);
  const profileWrapRef = useRef(null);
  const [profileModal, setProfileModal] = useState(null);
  const [mineItems,setMineItems] = useState([]);
  const [requests,setRequests] = useState({sent:[],received:[]});
  const [dashboard,setDashboard] = useState(null);
  const [active,setActive] = useState("Explore");
  const [theme, setTheme] = useState(
    () => localStorage.getItem("reuse-theme") || "system"
  );
  const [displayPreferences, setDisplayPreferences] = useState(() => ({
    density: localStorage.getItem("reuse-card-density") || "comfortable",
    layout: localStorage.getItem("reuse-listing-layout") || "grid",
  }));

  const [preferredPickup, setPreferredPickup] = useState(
    () => localStorage.getItem("reuse-preferred-pickup") || ""
  );
  async function loadAdminDashboard() {
  setAdminDashboardLoading(true);
  setAdminDashboardError("");

  try {
    const data = await api("/api/admin/dashboard", { token });
    setAdminDashboard(data);
  } catch (error) {
    setAdminDashboardError(error.message);
  } finally {
    setAdminDashboardLoading(false);
  }
}
async function loadPlatformSettings() {
  setPlatformSettingsLoading(true);
  setPlatformSettingsError("");

  try {
    const data = await api("/api/admin/settings", { token });
    setPlatformSettings(data.settings);
  } catch (error) {
    setPlatformSettingsError(error.message);
  } finally {
    setPlatformSettingsLoading(false);
  }
}

async function savePlatformSettings(updatedSettings) {
  setPlatformSettingsSaving(true);
  setPlatformSettingsError("");

  try {
    const data = await api("/api/admin/settings", {
      method: "PUT",
      token,
      body: JSON.stringify(updatedSettings)
    });

    setPlatformSettings(data.settings);
    notify("Platform settings saved successfully.");
  } catch (error) {
    setPlatformSettingsError(error.message);
    notify(error.message);
  } finally {
    setPlatformSettingsSaving(false);
  }
}
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState("All items");
  const [mode,setMode] = useState("All ways to reuse");
  const [sort,setSort] = useState("recent");
  const [modal,setModal] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [selected,setSelected] = useState(null);
  const [sellerProfileId, setSellerProfileId] = useState(null);
  const [sellerProfile, setSellerProfile] = useState(null);
  const [sellerProfileLoading, setSellerProfileLoading] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState({
  receiveRequestNotifications: true,
  receivePickupNotifications: true,
  receiveSavedSearchNotifications: true,
});

  const [preferencesLoading, setPreferencesLoading] = useState(false);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  useEffect(() => {
  const match = location.pathname.match(/^\/seller\/([^/]+)\/?$/);

  if (match) {
    setSellerProfileId(decodeURIComponent(match[1]));
  } else {
    setSellerProfileId(null);
    setSellerProfile(null);
  }
}, [location.pathname]);

useEffect(() => {
  if (user?.role !== "ADMIN") return;

  if (active === "Admin Dashboard") {
    loadAdminDashboard();
  }

  if (active === "Platform Settings") {
    loadPlatformSettings();
  }
}, [active, user?.role]);

  const [toast,setToast] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [mobileMenu,setMobileMenu] = useState(false);
  const notify = (message) => {setToast(message); window.setTimeout(()=>setToast(""),2600);};

const loadNotificationPreferences = async () => {
  try {
    setPreferencesLoading(true);

    const data = await api("/api/notifications/preferences", {
      token,
    });

    setNotificationPreferences(data);
  } catch (error) {
    notify(error.message);
  } finally {
    setPreferencesLoading(false);
  }
};

const updateNotificationPreference = async (field, value) => {
  const previousPreferences = notificationPreferences;

  setNotificationPreferences((prev) => ({
    ...prev,
    [field]: value,
  }));

  try {
    setPreferencesSaving(true);

    const data = await api("/api/notifications/preferences", {
      method: "PATCH",
      token,
      body: JSON.stringify({ [field]: value }),
    });

    setNotificationPreferences(data.preferences);
  } catch (error) {
    setNotificationPreferences(previousPreferences);
    notify(error.message);
  } finally {
    setPreferencesSaving(false);
  }
};


const load = async (authToken = token) => {
  const [
    itemsData,
    requestData,
    dashData,
    mineData,
    notificationData,
    favoritesData,
    savedSearchesData
  ] = await Promise.all([
    api(`/api/items?q=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}&mode=${encodeURIComponent(mode)}&sort=${sort}`),
    api("/api/requests", { token: authToken }),
    api("/api/dashboard", { token: authToken }),
    api("/api/items/mine", { token: authToken }),
    api("/api/notifications", { token: authToken }),
    api("/api/favorites", { token: authToken }),
    api("/api/saved-searches", { token: authToken })
  ]);

  setItems(itemsData.items.map(normalizeItem));
  setRequests(requestData);
  setDashboard(dashData);
  setMineItems(mineData.items.map(normalizeItem));

  setNotifications(notificationData.notifications);
  setUnreadCount(notificationData.unreadCount);

  setFavorites(
    favoritesData.favorites.map(favorite => normalizeItem(favorite.item))
  );

  setSavedSearches(savedSearchesData.searches);
};

  useEffect(()=>{
    if(!token){setItems([]);setRequests({sent:[],received:[]});setDashboard(null);return;}
    api("/api/auth/me",{token}).then(({user:u})=>{setUser(u);localStorage.setItem("reuse-user",JSON.stringify(u));}).catch(()=>logout());
  },[]);
  useEffect(()=>{if(token){load().catch(e=>setError(e.message));}},[token,query,category,mode,sort]);

  useEffect(() => {
    if (!token) return;

    const refreshInterval = setInterval(() => {
      load().catch(e => setError(e.message));
    }, 5000);

    return () => clearInterval(refreshInterval);
  }, [token, query, category, mode, sort]);

  useEffect(()=>{if(token && active==="My listings"){api("/api/items/mine",{token}).then(({items:mine})=>setMineItems(mine.map(normalizeItem))).catch(e=>setError(e.message));}},[token,active]);

    useEffect(() => {
      if (!sellerProfileId || !token) {
        setSellerProfile(null);
        return;
      }

      const fetchSellerProfile = async () => {
        setSellerProfileLoading(true);
        setSellerProfile(null);

        try {
          const data = await api(
            `/api/reviews/seller/${sellerProfileId}`,
            { token }
          );

          setSellerProfile(data);
        } catch (error) {
          setError(error.message);
          setSellerProfileId(null);
        } finally {
          setSellerProfileLoading(false);
        }
      };

      fetchSellerProfile();
    }, [sellerProfileId, token]);

  useEffect(() => {
  if (!notificationOpen && !profileOpen) return;



  const handleOutsideClick = (event) => {
    if (
      notificationWrapRef.current &&
      !notificationWrapRef.current.contains(event.target)
    ) {
      setNotificationOpen(false);
    }

    if (
      profileWrapRef.current &&
      !profileWrapRef.current.contains(event.target)
    ) {
      setProfileOpen(false);
    }
  };

  document.addEventListener("mousedown", handleOutsideClick);

  return () => {
    document.removeEventListener("mousedown", handleOutsideClick);
  };
}, [notificationOpen, profileOpen]);
  useEffect(() => {
    const applyTheme = () => {
      const systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;

      const resolvedTheme =
        theme === "system"
          ? (systemDark ? "dark" : "light")
          : theme;

      document.documentElement.setAttribute(
        "data-theme",
        resolvedTheme
      );

      localStorage.setItem("reuse-theme", theme);
    };

    applyTheme();

    const mediaQuery = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );

    if (theme === "system") {
      mediaQuery.addEventListener("change", applyTheme);
    }

    return () => {
      mediaQuery.removeEventListener("change", applyTheme);
    };
  }, [theme]);
  useEffect(() => {
  localStorage.setItem("reuse-card-density", displayPreferences.density);
  localStorage.setItem("reuse-listing-layout", displayPreferences.layout);
  localStorage.setItem("reuse-preferred-pickup", preferredPickup);
}, [displayPreferences, preferredPickup]);
  const logout = () => {localStorage.removeItem("reuse-token");localStorage.removeItem("reuse-user");setToken("");setUser(null);setItems([]);setFavorites([]);setRequests({sent:[],received:[]});setDashboard(null);setActive("Explore");notify("You have been logged out.");};
  const completeProfileSetup = async (profileData) => {
    const result = await api("/api/auth/profile", {
      method: "PATCH",
      token,
      body: profileData
    });
    setUser(result.user);
    localStorage.setItem("reuse-user", JSON.stringify(result.user));
    setProfileSetupOpen(false);
    notify("Your profile has been saved.");
  };

  const skipProfileSetup = () => {
    setProfileSetupOpen(false);
    notify("You can complete your profile anytime from your account settings.");
  };

  const authenticate = async (payload) => {
    setBusy(true);setError("");
    try {
      const registering = authMode === "register";
      const result = await api(`/api/auth/${registering ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      localStorage.setItem("reuse-token", result.token);
      localStorage.setItem("reuse-user", JSON.stringify(result.user));
      setToken(result.token);
      setUser(result.user);
      if (registering) {
        setProfileSetupOpen(true);
        notify("Your account has been created.");
      } else {
        notify("Welcome back!");
      }
    }
    catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const addItem = async (data) => {
    setBusy(true);
    try {const body=new FormData();body.append("title",data.title);body.append("description",data.description||"No additional description provided.");body.append("category",data.category);body.append("mode",modeToApi(data.mode));body.append("price",data.mode==="Sell"?String(Number(data.price||0)):"0");body.append("condition",conditionToApi(data.condition));
    body.append("location",data.location.trim());data.images.forEach((file) => {
    body.append("images", file);
  });
    await api("/api/items",{method:"POST",token,body});setModal(null);setActive("My listings");await load();notify("Your item has been listed!");}
    catch(e){notify(e.message);}finally{setBusy(false);}
  };
  const requestItem = async (item, dueDate) => {
  setBusy(true);

  try {
    await api("/api/requests", {
      method: "POST",
      token,
      body: JSON.stringify({
        itemId: item.id,
        ...(dueDate ? { dueDate: new Date(`${dueDate}T23:59:59`).toISOString() } : {})
      })
    });

    setModal(null);
    await load();
    notify("Request sent to the item owner!");
  } catch (e) {
    notify(e.message);
  } finally {
    setBusy(false);
  }
};
  const changeRequest = async (id,status) => {
    try {await api(`/api/requests/${id}/status`,{method:"PATCH",token,body:JSON.stringify({status})});await load();notify(`Request ${status.toLowerCase()}.`);}
    catch(e){notify(e.message);}
  };
  const markNotificationRead = async (id) => {
  try {
    await api(`/api/notifications/${id}/read`, {
      method: "PATCH",
      token
    });

    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, isRead: true } : n)
    );

    setUnreadCount(prev => Math.max(0, prev - 1));
  } catch (e) {
    notify(e.message);
  }
};

const markAllNotificationsRead = async () => {
  try {
    await api("/api/notifications/read-all", {
      method: "PATCH",
      token
    });

    setNotifications(prev =>
      prev.map(n => ({ ...n, isRead: true }))
    );

    setUnreadCount(0);
  } catch (e) {
    notify(e.message);
  }
};


const updateProfile = async (profileData) => {
  try {
    const result = await api("/api/auth/profile", {
      method: "PATCH",
      token,
      body: profileData
    });

    setUser(result.user);
    localStorage.setItem("reuse-user", JSON.stringify(result.user));
    setProfileModal(null);
    notify("Profile updated successfully.");
  } catch (e) {
    notify(e.message);
    throw e;
  }
};



const deleteOwnAccount = async (password) => {
  await api("/api/auth/me", {
    method: "DELETE",
    token,
    body: JSON.stringify({ password }),
  });
  setProfileModal(null);
  logout();
  notify("Your account has been permanently deleted.");
};

const updatePassword = async (currentPassword, newPassword) => {
  try {
    await api("/api/auth/password", {
      method: "PATCH",
      token,
      body: JSON.stringify({ currentPassword, newPassword })
    });

    setProfileModal(null);
    notify("Password changed successfully.");
  } catch (e) {
    notify(e.message);
  }
};

const updateItem = async (id, data) => {
  setBusy(true);

  try {
    const body = new FormData();

    body.append("title", data.title);
    body.append("description", data.description);
    body.append("category", data.category);
    body.append("mode", modeToApi(data.mode));
    body.append(
      "price",
      data.mode === "Sell" ? String(Number(data.price || 0)) : "0"
    );
    body.append("condition", conditionToApi(data.condition));
    body.append("location", data.location || "SRM AP Campus");

    body.append(
      "existingImageUrls",
      JSON.stringify(data.existingImageUrls || [])
    );

    (data.newImages || []).forEach(file => {
      body.append("images", file);
    });

    await api(`/api/items/${id}`, {
      method: "PATCH",
      token,
      body
    });

    setModal(null);
    await load();
    notify("Listing updated.");
  } catch (e) {
    notify(e.message);
  } finally {
    setBusy(false);
  }
};
const saveSearch = () => {
  setEditingSearch(null);
  setSaveSearchModal(true);
};



const createSavedSearch = async (data) => {
  if (!data.name.trim()) {
    notify("Please enter a name for this search.");
    return;
  }

  setBusy(true);

  try {
    const result = await api("/api/saved-searches", {
      method: "POST",
      token,
      body: JSON.stringify({
        name: data.name.trim(),
        query: data.query,
        category: data.category,
        mode: data.mode,
        sort: data.sort
      })
    });

    setSavedSearches(prev => [result.search, ...prev]);
    setSaveSearchModal(false);
    notify("Search saved successfully!");
  } catch (e) {
    notify(e.message);
  } finally {
    setBusy(false);
  }
};



const updateSavedSearch = async (data) => {
  if (!editingSearch) return;

  setBusy(true);

  try {
    const result = await api(`/api/saved-searches/${editingSearch.id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(data)
    });

    setSavedSearches(prev =>
      prev.map(search =>
        search.id === editingSearch.id ? result.search : search
      )
    );

    setEditingSearch(null);
    setSaveSearchModal(false);
    notify("Saved search updated successfully!");
  } catch (e) {
    notify(e.message);
  } finally {
    setBusy(false);
  }
};

const editSavedSearch = (search) => {
  setEditingSearch(search);
  setSaveSearchModal(true);
};

const applySavedSearch = (search) => {
  setQuery(search.query);
  setCategory(search.category);
  setMode(search.mode);
  setSort(search.sort);
  setActive("Explore");
  notify(`Applied "${search.name}".`);
};

const deleteSavedSearch = async (id) => {
  try {
    await api(`/api/saved-searches/${id}`, {
      method: "DELETE",
      token
    });

    setSavedSearches(prev => prev.filter(search => search.id !== id));
    notify("Saved search deleted.");
  } catch (e) {
    notify(e.message);
  }
};



const submitReport = async (data) => {
  setBusy(true);

  try {
    await api("/api/reports", {
      method: "POST",
      token,
      body: JSON.stringify(data)
    });

    setReportTarget(null);
    notify("Report submitted successfully. Thank you for helping keep ReUse Campus safe!");
  } catch (e) {
    notify(e.message);
  } finally {
    setBusy(false);
  }
};


  const deleteItem = async (id) => {
    try {await api(`/api/items/${id}`,{method:"DELETE",token});await load();notify("Listing removed.");}
    catch(e){notify(e.message);}
  };
  const toggleFavorite = async (item) => {
  const isSaved = favorites.some(favorite => favorite.id === item.id);

  try {
    if (isSaved) {
      await api(`/api/favorites/${item.id}`, {
        method: "DELETE",
        token
      });

      setFavorites(prev => prev.filter(favorite => favorite.id !== item.id));
      notify("Removed from wishlist.");
    } else {
      await api(`/api/favorites/${item.id}`, {
        method: "POST",
        token
      });

      setFavorites(prev => [item, ...prev]);
      notify("Added to wishlist.");
    }
  } catch (e) {
    notify(e.message);
  }
};
  const filtered = items;

  const nav = [
  {name:"Explore",icon:Search},
  {name:"My listings",icon:Package},
  {name:"My wishlist",icon:Heart},
  {name:"My requests",icon:ArrowLeftRight},
  {name:"Saved Searches",icon:Bookmark},
  {name:"Dashboard",icon:LayoutDashboard}
];
  if (!token || !user) {
    return <AuthScreen mode={authMode} setMode={m=>{setAuthMode(m);setError("");}} onSubmit={authenticate} busy={busy} error={error}/>;
  }
  if (profileSetupOpen) {
    return <ProfileSetupScreen user={user} onSave={completeProfileSetup} onSkip={skipProfileSetup}/>;
  }
  return <div className="app-shell">

<aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
  <div className="brand">
    <div className="brand-mark"><Leaf size={21}/></div>
    <div>
      <strong>reuse<span>campus</span></strong>
      <small>THE CAMPUS MARKETPLACE</small>
    </div>
    <button className="mobile-close icon-button" onClick={() => setMobileMenu(false)}>
      <X size={18}/>
    </button>
  </div>

  <div className="campus-pill">
    <span className="online-dot"/> SRM AP community <ChevronDown size={14}/>
  </div>

  <p className="nav-label">WORKSPACE</p>
  <nav>
    {[
      ...nav,
      ...(user?.role === "ADMIN"
        ? [
            { name: "Admin Dashboard", icon: LayoutDashboard },
            { name: "User Management", icon: Users },
            { name: "Admin Reports", icon: Flag },
            { name: "Listing Management", icon: Package },
            { name: "Platform Settings", icon: Settings }
          ]
        : [])
    ].map(({ name, icon: Icon }) => (
      <button
        key={name}
        className={`nav-link ${active === name ? "active" : ""}`}
        onClick={() => {
        setActive(name);
        setMobileMenu(false);
        setNotificationOpen(false);
        setProfileOpen(false);
      }}
      >
        <Icon size={18}/>
        <span>{name}</span>
        {name === "My requests" && (() => {
          const activeRequestCount = [
            ...(requests.sent || []),
            ...(requests.received || [])
          ].filter((request) =>
            ["PENDING", "APPROVED", "RETURN_REQUESTED"].includes(request.status)
          ).length;

          return activeRequestCount > 0 ? (
            <em>{activeRequestCount}</em>
          ) : null;
        })()}
      </button>
    ))}
  </nav>

  <div className="sidebar-bottom">
    {user?.role !== "ADMIN" && (
      <div className="impact-card">
        <div className="impact-icon"><Sparkles size={17}/></div>
        <strong>Small actions.<br/>Big impact.</strong>
        <p>Every reused item is one less item wasted.</p>
        <div className="impact-leaves">✳ ✳ ✳</div>
      </div>
    )}

    {/* Updated profile row */}
    <div className="profile-row">
      <button
        className="profile-trigger"
        onClick={() => setProfileModal("profile")}
      >

        <div className="avatar avatar-dark">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl.startsWith("http") ? user.avatarUrl : `${API}${user.avatarUrl}`}
              alt={user.name}
            />
          ) : (
            user.name.trim().charAt(0).toUpperCase()
          )}
        </div>

        <div className="profile-copy">
          <strong>{user.name}</strong>
          <small>View profile</small>
        </div>
      </button>

      <button
        className="icon-button"
        title="Log out"
        onClick={logout}
      >
        <LogOut size={16}/>
      </button>
    </div>
  </div>
</aside>

    <main className="main-area"><header className="topbar"><button className="icon-button mobile-menu" onClick={()=>setMobileMenu(true)}><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <b>{active}</b></div><div className="top-actions"><span className="top-campus">
  <MapPin size={14}/> SRM University-AP
</span>

<div className="notification-wrap" ref={notificationWrapRef}>
  <button
    className="icon-button notification-trigger"
    title="Notifications"
    onClick={async () => {
      const opening = !notificationOpen;

      setNotificationOpen(opening);

      if (opening && unreadCount > 0) {
        await markAllNotificationsRead();
      }
    }}
  >
    <Bell size={19} />

    {unreadCount > 0 && (
      <span className="notification-badge">
        {unreadCount > 99 ? "99+" : unreadCount}
      </span>
    )}
  </button>

  {notificationOpen && (
    <div className="notification-dropdown">
      <div className="notification-header">
        <strong>Notifications</strong>

        {unreadCount > 0 && (
          <button onClick={markAllNotificationsRead}>
            Mark all read
          </button>
        )}
      </div>

      <div className="notification-list">
        {notifications.length === 0 ? (
          <p className="notification-empty">
            You're all caught up!
          </p>
        ) : (
          notifications.map(notification => (
            <button
              key={notification.id}
              className={`notification-item ${
                notification.isRead ? "read" : "unread"
              }`}

              onClick={() => {
                if (notification.type.startsWith("REQUEST_")) {
                  setActive("My requests");
                }

                if (notification.type === "SAVED_SEARCH_MATCH" && notification.itemId) {
                  const matchingItem = items.find(
                    item => item.id === notification.itemId
                  );

                  if (matchingItem) {
                    setActive("Explore");
                    setSelected(matchingItem);
                    setModal("detail");
                  } else {
                    notify("This listing is no longer available.");
                  }
                }

                setNotificationOpen(false);
                setProfileOpen(false);
                setMobileMenu(false);

                if (!notification.isRead) {
                  markNotificationRead(notification.id);
                }
              }}

            >
              <strong>{notification.title}</strong>
              <p>{notification.message}</p>
              <small>
                {new Date(notification.createdAt).toLocaleString()}
              </small>
            </button>
          ))
        )}
      </div>
    </div>
  )}
</div>

<div className="profile-menu-wrap" ref={profileWrapRef}>

<button
  className="avatar avatar-small"
  title="Account menu"
  onClick={() => setProfileOpen(!profileOpen)}
>
  {user.avatarUrl ? (
    <img
      src={user.avatarUrl.startsWith("http") ? user.avatarUrl : `${API}${user.avatarUrl}`}
      alt={user.name}
    />
  ) : (
    user.name.trim().charAt(0).toUpperCase()
  )}
</button>



{profileOpen && (
  <div className="profile-dropdown">
    <div className="profile-dropdown-header">
      <strong>{user.name}</strong>
      <small>{user.email}</small>
    </div>

    <button
      onClick={() => {
        setProfileOpen(false);
        setProfileModal("profile");
      }}
    >
      <User size={16} /> View / edit profile
    </button>

    <button
      onClick={() => {
        setProfileOpen(false);
        setProfileModal("password");
      }}
    >
      <LockKeyhole size={16} /> Change password
    </button>

    <button
      onClick={() => {
        setProfileOpen(false);
        setActive("Settings");
      }}
    >
      <Settings size={16} /> Settings
    </button>

    <button className="profile-logout" onClick={logout}>
      <LogOut size={16} /> Logout
    </button>
  </div>
)}

</div></div></header>
      <div className="content">
        {error&&<div className="inline-error">{error}<button onClick={()=>setError("")}><X size={14}/></button></div>}
        {sellerProfileId && (
        <div className="seller-profile-page">
          <div className="seller-profile-page-top">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setActive("Explore");
                navigate("/");
              }}
            >
              <ArrowLeftRight size={16} />
              Back to Explore
            </button>

            <span className="eyebrow muted">SELLER PROFILE</span>
          </div>

          {sellerProfileLoading || !sellerProfile ? (
            <div className="seller-profile-loading">
              Loading seller profile...
            </div>
          ) : (
            <>
              <div className="seller-profile-header">
                <div className="avatar">
                  {initials(sellerProfile.seller.name)}
                </div>

                <div>
                  <h2>{sellerProfile.seller.name}</h2>
                  <p>
                    {sellerProfile.seller.department || "SRM AP Student"}
                    {sellerProfile.seller.studyYear
                      ? ` · Year ${sellerProfile.seller.studyYear}`
                      : ""}
                  </p>
                </div>
              </div>

              {sellerProfile.seller.bio && (
                <p className="seller-profile-bio">
                  {sellerProfile.seller.bio}
                </p>
              )}

              <div className="seller-rating-summary">
                <strong>
                  ★ {sellerProfile.reviewCount > 0
                    ? sellerProfile.averageRating.toFixed(1)
                    : "New seller"}
                </strong>
                <span>{sellerProfile.reviewCount} reviews</span>
              </div>

              <div className="seller-profile-section">
                <h3>Student reviews</h3>

                {sellerProfile.reviews.length === 0 ? (
                  <p>No reviews yet.</p>
                ) : (
                  sellerProfile.reviews.map((review) => (
                    <div className="seller-review" key={review.id}>
                      <div className="seller-review-top">
                        <strong>{review.reviewer.name}</strong>
                        <span>
                          {"★".repeat(review.rating)}
                          {"☆".repeat(5 - review.rating)}
                        </span>
                      </div>

                      {review.comment && <p>{review.comment}</p>}

                      <small>
                        {new Date(review.createdAt).toLocaleDateString()}
                      </small>
                    </div>
                  ))
                )}
              </div>

              <div className="seller-profile-section">
                <h3>Active listings ({sellerProfile.listings.length})</h3>

                {sellerProfile.listings.length === 0 ? (
                  <p>No active listings.</p>
                ) : (
                  <div className="seller-profile-listings">
                    {sellerProfile.listings.map((listing) => (
                      <button
                        key={listing.id}
                        type="button"
                        className="seller-profile-listing"
                        onClick={() => {
                          const item = items.find(
                            (i) => i.id === listing.id
                          );

                          if (item) {
                            setSelected(item);
                            setActive("Explore");
                            navigate("/");
                            setModal("detail");
                          } else {
                            notify("This listing is not currently in Explore.");
                          }
                        }}
                      >
                        <div className="seller-profile-listing-image">
                          {listing.imageUrl ? (
                            <img
                              src={`${API}${listing.imageUrl}`}
                              alt={listing.title}
                            />
                          ) : (
                            <span>{emojiFor(listing)}</span>
                          )}

                          <span className="seller-profile-listing-mode">
                            {modeFromApi(listing.mode)}
                          </span>
                        </div>

                        <div className="seller-profile-listing-info">
                          <small>{listing.category}</small>
                          <strong>{listing.title}</strong>

                          <div className="seller-profile-listing-footer">
                            <span>{money(listing.price)}</span>
                            <span>View listing ↗</span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {!sellerProfileId && (
        <>
        {active === "Explore" && (

          <Explore
            query={query}
            setQuery={setQuery}
            category={category}
            setCategory={setCategory}
            mode={mode}
            setMode={setMode}
            sort={sort}
            setSort={setSort}
            filtered={filtered}
            onSelect={item => {
              setSelected(item);
              setModal("detail");
            }}
            onCreate={() => setModal("create")}
            isFavorite={item =>
              favorites.some(favorite => favorite.id === item.id)
            }
            onToggleFavorite={toggleFavorite}
            onSaveSearch={saveSearch}
            listingDensity={displayPreferences.density}
            listingLayout={displayPreferences.layout}
          />

        )}
        {active==="My listings"&&<MyListings items={mineItems} onCreate={()=>setModal("create")} onDelete={deleteItem} onEdit={item=>{setSelected(item);setModal("edit");}} onSelect={item=>{setSelected(item);setModal("detail");}}/>}
        {active === "My requests" && (
          <MyRequests
            requests={requests}
            onChange={changeRequest}
            userId={user.id}
            token={token}
            notify={notify}
            onRequestsRefresh={setRequests}
            preferredPickup={preferredPickup}
          />
        )}
        {active === "Settings" && (
          <SettingsPage
            preferences={notificationPreferences}
            preferencesLoading={preferencesLoading}
            preferencesSaving={preferencesSaving}
            onLoadPreferences={loadNotificationPreferences}
            onUpdatePreference={updateNotificationPreference}
            theme={theme}
            onThemeChange={setTheme}
            displayPreferences={displayPreferences}
            setDisplayPreferences={setDisplayPreferences}
            preferredPickup={preferredPickup}
            setPreferredPickup={setPreferredPickup}
          />
        )}
        {active==="My wishlist"&&<Wishlist items={favorites} onSelect={item=>{setSelected(item);setModal("detail");}} onToggleFavorite={toggleFavorite}/>}

        {active === "Saved Searches" && (
          <SavedSearchesPage
            searches={savedSearches}
            onApply={applySavedSearch}
            onDelete={deleteSavedSearch}
            onEdit={editSavedSearch}
          />
        )}

        {active==="Dashboard"&&<Dashboard items={items} requests={requests} data={dashboard}/>}
        {active === "Admin Dashboard" && user?.role === "ADMIN" && (
          <AdminDashboard
            data={adminDashboard}
            loading={adminDashboardLoading}
            error={adminDashboardError}
            onRefresh={loadAdminDashboard}
          />
        )}
        {active === "User Management" && user?.role === "ADMIN" && (
          <AdminUserManagement
            token={token}
            currentUser={user}
            onNotify={notify}
          />
        )}
        {active === "Admin Reports" && user?.role === "ADMIN" && (
          <AdminReports
            token={token}
            onNotify={notify}
          />
        )}
        {active === "Listing Management" && user?.role === "ADMIN" && (
          <AdminListingManagement token={token} onNotify={notify}/>
        )}
        {active === "Platform Settings" && user?.role === "ADMIN" && (
          <PlatformSettings
            settings={platformSettings}
            loading={platformSettingsLoading}
            saving={platformSettingsSaving}
            error={platformSettingsError}
            onSave={savePlatformSettings}
          />
        )}
        <footer className="footer"><span>© 2026 ReUse Campus</span><span>Made for a more thoughtful campus <Heart size={12} fill="currentColor"/></span></footer>
        </>
        )}
      </div>
    </main>
    {modal==="create"&&<CreateModal onClose={()=>setModal(null)} onSubmit={addItem} busy={busy}/>}

    {saveSearchModal && (
      <SaveSearchModal
        initialSearch={editingSearch}
        initialFilters={{
          query,
          category,
          mode,
          sort
        }}
        onClose={() => {
          setSaveSearchModal(false);
          setEditingSearch(null);
        }}
        onSubmit={editingSearch ? updateSavedSearch : createSavedSearch}
        busy={busy}
      />
    )}


    {modal==="edit"&&selected&&<EditModal item={selected} onClose={()=>setModal(null)} onSubmit={data=>updateItem(selected.id,data)} busy={busy}/>}

    {modal === "detail" && selected && (
  <DetailModal
    item={selected}
    currentUserId={user.id}
    onClose={() => setModal(null)}
    onRequest={requestItem}
    busy={busy}
    own={selected.ownerId === user.id}
    onSellerClick={(sellerId) => {
      setModal(null);
      navigate(`/seller/${sellerId}`);
    }}
    onReportListing={(itemId) => {
      setReportTarget({
        target: "LISTING",
        itemId
      });
      setModal(null);
    }}
  />
)}






    {toast&&<div className="toast"><CircleCheck size={17}/>{toast}</div>}
    {profileModal && (
  <ProfileModal
    user={user}
    mode={profileModal}
    onClose={() => setProfileModal(null)}
    onSave={updateProfile}
    onPasswordChange={updatePassword}
    onDeleteAccount={deleteOwnAccount}
  />
)}
{reportTarget && (
  <ReportModal
    target={reportTarget}
    onClose={() => setReportTarget(null)}
    onSubmit={submitReport}
    busy={busy}
  />
)}
  </div>;
}

const loadNotificationPreferences = async () => {
  try {
    setPreferencesLoading(true);

    const data = await api("/api/notifications/preferences", {
      token: authToken,
    });

    setNotificationPreferences(data);
  } catch (error) {
    notify(error.message);
  } finally {
    setPreferencesLoading(false);
  }
};

const updateNotificationPreference = async (field, value) => {
  const previousPreferences = notificationPreferences;

  const updatedPreferences = {
    ...previousPreferences,
    [field]: value,
  };

  setNotificationPreferences(updatedPreferences);

  try {
    setPreferencesSaving(true);

    const data = await api("/api/notifications/preferences", {
      method: "PATCH",
      token: authToken,
      body: JSON.stringify({ [field]: value }),
    });

    setNotificationPreferences(data.preferences);
  } catch (error) {
    setNotificationPreferences(previousPreferences);
    notify(error.message);
  } finally {
    setPreferencesSaving(false);
  }
};



function SettingsPage({preferences,
  preferencesLoading,
  preferencesSaving,
  onLoadPreferences,
  onUpdatePreference,
  theme,
  onThemeChange,
  displayPreferences,
  setDisplayPreferences,
  preferredPickup,
  setPreferredPickup,}) {
  const [selectedSetting, setSelectedSetting] = useState(null);
  const [accessibility, setAccessibility] = useState(() => ({
  fontSize: localStorage.getItem("reuse-font-size") || "normal",
  highContrast: localStorage.getItem("reuse-high-contrast") === "true",
  reducedMotion: localStorage.getItem("reuse-reduced-motion") === "true",
  }));


  useEffect(() => {
  localStorage.setItem("reuse-font-size", accessibility.fontSize);
  localStorage.setItem("reuse-high-contrast", accessibility.highContrast);
  localStorage.setItem("reuse-reduced-motion", accessibility.reducedMotion);

  document.documentElement.dataset.fontSize = accessibility.fontSize;
  document.documentElement.dataset.highContrast = accessibility.highContrast;
  document.documentElement.dataset.reducedMotion = accessibility.reducedMotion;
}, [accessibility]);
  const settingsGroups = [
    {
      title: "Preferences",
      subtitle: "Control how the platform works for you.",
      icon: "sliders",
      items: [
        {
          title: "Notification Preferences",
          description: "Manage the alerts and updates you receive.",
          icon: "bell",
          action: "notifications",
        },
        {
          title: "App Preferences",
          description: "Customize your ReUse Campus experience.",
          icon: "settings",
          action: "preferences",
        },
      ],
    },
    {
      title: "Legal & Community",
      subtitle: "Policies, guidelines and platform rules.",
      icon: "shield",
      items: [
        {
          title: "Terms and Conditions",
          description: "Read the terms for using our platform.",
          icon: "file",
          action: "terms",
        },
        {
          title: "Privacy Policy",
          description: "Understand how your information is handled.",
          icon: "lock",
          action: "privacy",
        },
        {
          title: "Community Guidelines",
          description: "Learn about acceptable community behaviour.",
          icon: "users",
          action: "guidelines",
        },
        {
          title: "Transaction & Borrowing Policy",
          description: "Understand buying, selling and borrowing rules.",
          icon: "package",
          action: "transactions",
        },
      ],
    },
    {
      title: "Help & Information",
      subtitle: "Get assistance and learn more about us.",
      icon: "help",
      items: [
        {
          title: "Help Centre",
          description: "Find answers to common questions.",
          icon: "circle-help",
          action: "help",
        },
        {
          title: "Contact Support",
          description: "Get help with a problem or concern.",
          icon: "mail",
          action: "support",
        },
        {
          title: "About ReUse Campus",
          description: "Learn more about our platform.",
          icon: "info",
          action: "about",
        },
      ],
    },
  ];

  const handleSettingsClick = (action) => {
    if (action === "notifications") {
      setSelectedSetting("notifications");
      onLoadPreferences();
      return;
    }

    setSelectedSetting(action);
  };

  const settingsContent = {
    terms: {
      title: "Terms and Conditions",
      description: "The rules for using ReUse Campus.",
      sections: [
        {
          title: "1. Purpose of the platform",
          body: "ReUse Campus is a campus marketplace designed to help students buy, sell, lend and borrow items within their campus community."
        },
        {
          title: "2. User responsibilities",
          body: "Users must provide accurate information, use respectful communication and ensure that listings accurately describe the items being offered."
        },
        {
          title: "3. Transactions",
          body: "Users are responsible for agreeing on prices, borrowing periods, pickup arrangements and other transaction details before proceeding."
        },
        {
          title: "4. Prohibited activity",
          body: "Users must not post misleading listings, engage in fraudulent activity, harass other users or list prohibited items."
        },
        {
          title: "5. Platform limitations",
          body: "ReUse Campus facilitates connections between users. Users should inspect items and exercise care when arranging transactions."
        }
      ]
    },

    privacy: {
      title: "Privacy Policy",
      description: "Understand how ReUse Campus handles your information.",
      sections: [
        {
          title: "Information we collect",
          body: "The platform may store information such as your name, email address, phone number, profile details, listings, transaction activity and preferences."
        },
        {
          title: "How information is used",
          body: "Information is used to operate the marketplace, manage accounts, facilitate transactions, coordinate pickups and provide notifications."
        },
        {
          title: "Information visibility",
          body: "Certain profile and contact information may be visible to other users when needed for marketplace interactions."
        },
        {
          title: "Data security",
          body: "We aim to protect stored information through appropriate technical safeguards. Users should keep their login credentials private."
        },
        {
          title: "Your choices",
          body: "You can update available profile information and notification preferences through the Settings section."
        }
      ]
    },

    guidelines: {
      title: "Community Guidelines",
      description: "Help us maintain a safe and respectful campus community.",
      sections: [
        {
          title: "Be respectful",
          body: "Treat buyers, sellers, lenders and borrowers with courtesy. Harassment, abusive language and discrimination are not acceptable."
        },
        {
          title: "Be honest",
          body: "Use accurate descriptions, genuine photographs and fair information when creating listings."
        },
        {
          title: "Communicate responsibly",
          body: "Respond to requests in a timely manner and communicate clearly about pickup times, locations and transaction changes."
        },
        {
          title: "Keep transactions safe",
          body: "Inspect items before completing a transaction and arrange handovers in suitable campus locations."
        },
        {
          title: "Report misuse",
          body: "Report suspicious listings, inappropriate behaviour or users who violate community expectations."
        }
      ]
    },

    transactions: {
      title: "Transaction & Borrowing Policy",
      description: "Understand the expectations for buying, selling, lending and borrowing.",
      sections: [
        {
          title: "Buying and selling",
          body: "Buyers and sellers should agree on the item condition, price and pickup arrangements before completing a transaction."
        },
        {
          title: "Borrowing items",
          body: "Borrowers should agree on a return date with the lender and take reasonable care of borrowed items."
        },
        {
          title: "Pickup coordination",
          body: "Both parties should agree on a pickup location and time. Use the pickup coordination feature to propose and confirm arrangements."
        },
        {
          title: "Handover confirmation",
          body: "Both parties should confirm the physical handover through the platform. Transaction completion should reflect the actual exchange."
        },
        {
          title: "Returns and cancellations",
          body: "Communicate promptly if a transaction needs to be cancelled or a borrowed item needs to be returned. Follow the available request workflow."
        }
      ]
    },

    help: {
      title: "Help Centre",
      description: "Quick answers to common questions about ReUse Campus.",
      sections: [
        {
          title: "How do I create a listing?",
          body: "Open My Listings and use the option to create a listing. Add the item details, price or borrowing information, and photographs."
        },
        {
          title: "How do I request an item?",
          body: "Explore the marketplace, open a listing and submit a request. You can track its progress under My Requests."
        },
        {
          title: "How does pickup coordination work?",
          body: "The buyer and seller can propose pickup details, respond to proposals and confirm the arrangement through My Requests."
        },
        {
          title: "How do I save an item?",
          body: "Use the heart icon on a listing to add it to your Wishlist."
        },
        {
          title: "How do saved search alerts work?",
          body: "Save a search with your preferred filters. You can receive a notification when a new listing matches it, if the alert preference is enabled."
        },
        {
          title: "How do I change my profile or preferences?",
          body: "Open your profile menu to access profile settings and the Settings section."
        }
      ]
    },

    support: {
      title: "Contact Support",
      description: "Need help with something? Here's how to reach the ReUse Campus team.",
      sections: [
        {
          title: "Account and profile issues",
          body: "For login, profile or account-related problems, contact the ReUse Campus project team with a description of the issue."
        },
        {
          title: "Listing and transaction issues",
          body: "Include the listing or transaction details when reporting a problem so the team can understand what happened."
        },
        {
          title: "Report a user or listing",
          body: "Use the reporting feature where available and provide a clear explanation of the concern."
        },
        {
          title: "What to include in a support request",
          body: "Describe the issue, explain the steps that led to it and include relevant screenshots if available. Never share your password."
        }
      ]
    },

    about: {
      title: "About ReUse Campus",
      description: "A marketplace built around reuse and student communities.",
      sections: [
        {
          title: "Our purpose",
          body: "ReUse Campus aims to make it easier for students to find, buy, sell, lend and borrow useful items within their campus community."
        },
        {
          title: "Why reuse?",
          body: "Giving items another life can reduce unnecessary purchases, encourage resource sharing and help build a more sustainable campus."
        },
        {
          title: "Built for campus life",
          body: "The platform brings together listings, requests, wishlists, saved searches, reviews, notifications and pickup coordination."
        },
        {
          title: "Our community",
          body: "ReUse Campus works best when students participate honestly, communicate respectfully and take responsibility for their transactions."
        }
      ]
    }
  };




  return (
    <div className="settings-page">
      {selectedSetting === "notifications" ? (
        <div className="notification-preferences-page">
          <button
            type="button"
            className="settings-back-button"
            onClick={() => setSelectedSetting(null)}
          >
            <ChevronRight
              size={18}
              style={{ transform: "rotate(180deg)" }}
            />
            Back to Settings
          </button>

          <div className="settings-heading">
            <h2>Notification Preferences</h2>
            <p>Choose which updates you'd like to receive.</p>
          </div>

          {preferencesLoading ? (
            <p>Loading your preferences...</p>
          ) : (
            <div className="settings-group">
              {[
                {
                  key: "receiveRequestNotifications",
                  title: "Request & Transaction Updates",
                  description:
                    "New requests, approvals, rejections, cancellations and returns.",
                },
                {
                  key: "receivePickupNotifications",
                  title: "Pickup Coordination",
                  description:
                    "Pickup proposals, confirmations and handover updates.",
                },
                {
                  key: "receiveSavedSearchNotifications",
                  title: "Saved Search Alerts",
                  description:
                    "New listings matching your saved searches.",
                },
              ].map((item) => (
                <div
                  className="notification-preference-row"
                  key={item.key}
                >
                  <div className="notification-preference-content">
                    <strong>{item.title}</strong>
                    <small>{item.description}</small>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences[item.key]}
                    aria-label={item.title}
                    disabled={preferencesSaving}
                    className={`preference-toggle ${
                      preferences[item.key] ? "enabled" : ""
                    }`}
                    onClick={() =>
                      onUpdatePreference(
                        item.key,
                        !preferences[item.key]
                      )
                    }
                  >
                    <span />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      ) : selectedSetting === "preferences" ? (
        <div className="settings-detail">
          <button
            type="button"
            className="settings-back-button"
            onClick={() => setSelectedSetting(null)}
          >
            <ChevronRight
              size={18}
              style={{ transform: "rotate(180deg)" }}
            />
            Back to Settings
          </button>

          <div className="settings-heading">
            <h2>App Preferences</h2>
            <p>Customize how ReUse Campus looks and feels.</p>
          </div>

          <div className="settings-preferences-grid">

            {/* Appearance */}
            <div className="settings-detail-card">
              <h3>Appearance</h3>
              <p>Choose your preferred app theme.</p>

              <div className="theme-options">
                {[
                  {
                    value: "light",
                    title: "Light",
                    description: "Always use light mode.",
                  },
                  {
                    value: "dark",
                    title: "Dark",
                    description: "Always use dark mode.",
                  },
                  {
                    value: "system",
                    title: "System",
                    description: "Follow your device settings.",
                  },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`theme-option ${
                      theme === option.value ? "selected" : ""
                    }`}
                    onClick={() => onThemeChange(option.value)}
                    aria-pressed={theme === option.value}
                  >
                    <span className="theme-option-radio">
                      {theme === option.value && <span />}
                    </span>

                    <span>
                      <strong>{option.title}</strong>
                      <small>{option.description}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Accessibility */}
            <div className="settings-detail-card">
              <h3>Accessibility</h3>
              <p>Adjust the interface to make it more comfortable to use.</p>

              <div className="settings-control-row">
                <div>
                  <strong>Font size</strong>
                  <small>Choose your preferred text size.</small>
                </div>

                <select
                  className="settings-select"
                  value={accessibility.fontSize}
                  onChange={(e) =>
                    setAccessibility((prev) => ({
                      ...prev,
                      fontSize: e.target.value,
                    }))
                  }
                >
                  <option value="normal">Normal</option>
                  <option value="large">Large</option>
                  <option value="extra-large">Extra large</option>
                </select>
              </div>

              <div className="settings-control-row">
                <div>
                  <strong>High contrast</strong>
                  <small>Increase contrast between text and backgrounds.</small>
                </div>

                <input
                  type="checkbox"
                  checked={accessibility.highContrast}
                  onChange={(e) =>
                    setAccessibility((prev) => ({
                      ...prev,
                      highContrast: e.target.checked,
                    }))
                  }
                />
              </div>

              <div className="settings-control-row">
                <div>
                  <strong>Reduce motion</strong>
                  <small>Reduce animations and transitions.</small>
                </div>

                <input
                  type="checkbox"
                  checked={accessibility.reducedMotion}
                  onChange={(e) =>
                    setAccessibility((prev) => ({
                      ...prev,
                      reducedMotion: e.target.checked,
                    }))
                  }
                />
              </div>
            </div>

            {/* Display Preferences */}
            <div className="settings-detail-card">
              <h3>Display Preferences</h3>
              <p>Choose how listings appear when you explore the marketplace.</p>

              <div className="settings-control-row">
                <div>
                  <strong>Card spacing</strong>
                  <small>Choose the density of listing cards.</small>
                </div>

                <select
                  className="settings-select"
                  value={displayPreferences.density}
                  onChange={(e) =>
                    setDisplayPreferences((prev) => ({
                      ...prev,
                      density: e.target.value,
                    }))
                  }
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </select>
              </div>

              <div className="settings-control-row">
                <div>
                  <strong>Default listing layout</strong>
                  <small>Choose your preferred marketplace layout.</small>
                </div>

                <select
                  className="settings-select"
                  value={displayPreferences.layout}
                  onChange={(e) =>
                    setDisplayPreferences((prev) => ({
                      ...prev,
                      layout: e.target.value,
                    }))
                  }
                >
                  <option value="grid">Grid</option>
                  <option value="list">List</option>
                </select>
              </div>
            </div>

            {/* Campus Preferences */}
            <div className="settings-detail-card">
              <h3>Campus Preferences</h3>
              <p>Save your usual campus pickup location for convenience.</p>

              <div className="settings-control-row">
                <div>
                  <strong>Preferred pickup location</strong>
                  <small>
                    You can still choose another location for individual transactions.
                  </small>
                </div>

                <select
                  className="settings-select"
                  value={preferredPickup}
                  onChange={(e) => setPreferredPickup(e.target.value)}
                >
                  <option value="">No preference</option>
                  <option value="SR Block">SR Block</option>
                  <option value="CV Raman Block">CV Raman Block</option>
                  <option value="Vikram Sarabhai Block">Vikram Sarabhai Block</option>
                  <option value="JC Bose Block">JC Bose Block</option>
                  <option value="Food Court">Food Court</option>
                  <option value="Flag Area">Flag Area</option>
                  <option value="Library">Library</option>
                  <option value="Hostels">Hostels</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

          </div>
        </div>

      ) : selectedSetting && settingsContent[selectedSetting] ? (
        <div className="settings-detail">
          <button
            type="button"
            className="settings-back-button"
            onClick={() => setSelectedSetting(null)}
          >
            <ChevronRight
              size={18}
              style={{ transform: "rotate(180deg)" }}
            />
            Back to Settings
          </button>

          <div className="settings-heading">
            <h2>{settingsContent[selectedSetting].title}</h2>
            <p>{settingsContent[selectedSetting].description}</p>
          </div>

          <div className="settings-preferences-grid">
            {settingsContent[selectedSetting].sections.map((section, index) => (
              <div className="settings-detail-card" key={index}>
                <h3>{section.title}</h3>
                <p>{section.body}</p>
              </div>
            ))}
          </div>
        </div>

      ) : (
        <>
          <div className="settings-heading">
            <h2>Settings</h2>
            <p>Personalize your ReUse Campus experience.</p>
          </div>

          <div className="settings-groups">
            {settingsGroups.map((group) => (
              <section
                className="settings-group"
                key={group.title}
              >
                <div className="settings-group-heading">
                  <h3>{group.title}</h3>
                  <p>{group.subtitle}</p>
                </div>

                <div className="settings-group-items">
                  {group.items.map((item) => (
                    <button
                      type="button"
                      className="settings-card"
                      key={item.action}
                      onClick={() => handleSettingsClick(item.action)}
                    >
                      <span className="settings-card-icon">
                        {item.icon === "bell" && <Bell size={20} />}
                        {item.icon === "settings" && <Settings size={20} />}
                        {item.icon === "book" && <BookOpen size={20} />}
                        {item.icon === "file" && <FileText size={20} />}
                        {item.icon === "lock" && <LockKeyhole size={20} />}
                        {item.icon === "users" && <Users size={20} />}
                        {item.icon === "package" && <Package size={20} />}
                        {item.icon === "circle-help" && <CircleHelp size={20} />}
                        {item.icon === "mail" && <Mail size={20} />}
                        {item.icon === "info" && <Info size={20} />}
                      </span>

                      <span className="settings-card-content">
                        <strong>{item.title}</strong>
                        <small>{item.description}</small>
                      </span>

                      <ChevronRight
                        size={19}
                        className="settings-card-arrow"
                      />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );


}



function ProfileSetupScreen({ user, onSave, onSkip }) {
  const [phone, setPhone] = useState(user.phone || "");
  const [department, setDepartment] = useState(user.department || "");
  const [branch, setBranch] = useState(user.branch || "");
  const [studyYear, setStudyYear] = useState(user.studyYear ? String(user.studyYear) : "");
  const [bio, setBio] = useState(user.bio || "");
  const [showPhone, setShowPhone] = useState(Boolean(user.showPhone));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("name", user.name || "");
      formData.append("phone", phone.trim());
      formData.append("department", department.trim());
      formData.append("branch", branch.trim());
      formData.append("studyYear", studyYear);
      formData.append("bio", bio.trim());
      formData.append("showPhone", String(showPhone));
      await onSave(formData);
    } catch (err) {
      setError(err.message || "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  
  return (
    <div className="profile-setup-layout">
      <style>{`
        .profile-setup-layout {
          min-height: 100vh;
          width: 100%;
          box-sizing: border-box;
          padding: 48px 6%;
          display: grid;
          grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr);
          align-items: center;
          justify-content: center;
          gap: 64px;
          background: #f7f8f3;
        }

        .profile-setup-brand {
          max-width: 460px;
          width: 100%;
          margin: auto;
        }

        .profile-brand-logo {
          display: flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 64px;
        }

        .profile-brand-mark {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          background: #285d46;
          color: white;
        }

        .profile-brand-name strong {
          display: block;
          font-size: 21px;
          color: #263c30;
          letter-spacing: -0.8px;
        }

        .profile-brand-name strong span {
          color: #648a6d;
        }

        .profile-brand-name small {
          display: block;
          margin-top: 3px;
          font-size: 9px;
          letter-spacing: 1.7px;
          color: #879087;
        }

        .profile-setup-copy .eyebrow {
          margin-bottom: 18px;
        }

        .profile-setup-copy h1 {
          font-size: clamp(38px, 4vw, 54px);
          line-height: 1.12;
          letter-spacing: -2px;
          color: #263c30;
          margin: 0 0 20px;
        }

        .profile-setup-copy h1 i {
          color: #648a6d;
          font-weight: 500;
        }

        .profile-setup-copy > p {
          max-width: 390px;
          font-size: 15px;
          line-height: 1.8;
          color: #788078;
        }

        .profile-setup-art {
          position: relative;
          height: 220px;
          margin: 38px 0 30px;
          border-radius: 24px;
          overflow: hidden;
          background: #e8eee3;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .profile-art-circle {
          position: absolute;
          width: 180px;
          height: 180px;
          border-radius: 50%;
          background: #d5e2d0;
        }

        .profile-art-items {
          position: relative;
          display: flex;
          align-items: center;
          gap: 18px;
          font-size: 43px;
        }

        .profile-art-items span {
          width: 76px;
          height: 76px;
          display: grid;
          place-items: center;
          border-radius: 22px;
          background: rgba(255,255,255,0.85);
          box-shadow: 0 8px 25px rgba(39,75,52,0.08);
          transform: rotate(-5deg);
        }

        .profile-art-items span:nth-child(2) {
          transform: translateY(-18px) rotate(5deg);
        }

        .profile-art-items span:nth-child(3) {
          transform: rotate(-3deg);
        }

        .profile-setup-foot {
          font-size: 10px;
          letter-spacing: 2px;
          color: #879087;
          font-weight: 600;
        }

        .profile-setup-form-wrap {
          width: 100%;
          display: flex;
          justify-content: center;
        }

        .profile-setup-form-wrap .auth-card {
          width: min(100%, 560px);
          box-sizing: border-box;
        }

        @media (max-width: 850px) {
          .profile-setup-layout {
            grid-template-columns: 1fr;
            padding: 32px 20px;
            gap: 20px;
          }

          .profile-setup-brand {
            display: none;
          }

          .profile-setup-form-wrap .auth-card {
            width: min(100%, 560px);
          }
        }

        @media (max-width: 480px) {
          .profile-setup-layout {
            padding: 20px 14px;
          }
        }
      `}</style>

      <section className="profile-setup-brand">
        <div className="profile-brand-logo">
          <div className="profile-brand-mark">
            <Leaf size={23} />
          </div>
          <div className="profile-brand-name">
            <strong>reuse<span>campus</span></strong>
            <small>THE CAMPUS MARKETPLACE</small>
          </div>
        </div>

        <div className="profile-setup-copy">
          <div className="eyebrow muted">
            A BETTER WAY TO SHARE ON CAMPUS
          </div>

          <h1>
            Your campus.<br />
            <i>Your community.</i>
          </h1>

          <p>
            Connect with fellow students, discover useful things
            and give your belongings a second life.
          </p>

          <div className="profile-setup-art">
            <div className="profile-art-circle" />
            <div className="profile-art-items">
              <span>📚</span>
              <span>🌱</span>
              <span>💡</span>
            </div>
          </div>

          <div className="profile-setup-foot">
            BUY LESS · WASTE LESS · SHARE MORE
          </div>
        </div>
      </section>

      <div className="profile-setup-form-wrap">
        <form className="auth-card" onSubmit={handleSubmit}>
          <div className="eyebrow muted">
            ONE LAST STEP · OPTIONAL
          </div>

          <h2>Complete your <i>profile.</i></h2>

          <p>
            Help other students recognise their campus community.
            You can skip this and add the details later.
          </p>

          <label className="field">
            <span>Department</span>
            <input
              maxLength={80}
              value={department}
              onChange={e => setDepartment(e.target.value)}
              placeholder="e.g. Engineering"
            />
          </label>

          <label className="field">
            <span>Branch / Specialisation</span>
            <input
              maxLength={100}
              value={branch}
              onChange={e => setBranch(e.target.value)}
              placeholder="e.g. CSE - AI & Future Technologies"
            />
          </label>

          <label className="field">
            <span>Study year</span>
            <select
              value={studyYear}
              onChange={e => setStudyYear(e.target.value)}
            >
              <option value="">Select year (optional)</option>
              <option value="1">1st Year</option>
              <option value="2">2nd Year</option>
              <option value="3">3rd Year</option>
              <option value="4">4th Year</option>
            </select>
          </label>

          <label className="field">
            <span>Phone number (optional)</span>
            <input
              type="tel"
              maxLength={20}
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="Your phone number"
            />
          </label>

          <label className="field">
            <span>About me (optional)</span>
            <textarea
              rows={3}
              maxLength={300}
              value={bio}
              onChange={e => setBio(e.target.value)}
              placeholder="A little about yourself..."
            />
          </label>

          <label
            className="field"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 10
            }}
          >
            <input
              type="checkbox"
              checked={showPhone}
              onChange={e => setShowPhone(e.target.checked)}
              style={{ width: 16, marginTop: 3 }}
            />
            <span>Allow other students to see my phone number</span>
          </label>

          <small className="upload-hint">
            Your phone number stays private unless you turn this on.
            You can change this preference later.
          </small>

          {error && <div className="auth-error">{error}</div>}

          <button
            className="primary-button auth-submit"
            disabled={saving}
            type="submit"
          >
            {saving ? "Saving…" : "Save and continue"}
            <ArrowUpRight size={16} />
          </button>

          <button
            type="button"
            onClick={onSkip}
            disabled={saving}
            style={{
              width: "100%",
              marginTop: 12,
              padding: "13px 18px",
              background: "transparent",
              color: "#64736a",
              border: "1px solid #dce3dc",
              borderRadius: "10px",
              fontSize: "13px",
              fontWeight: 600,
              fontFamily: "inherit",
              cursor: saving ? "not-allowed" : "pointer",
              transition: "all 0.2s ease"
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "#f1f5ef";
              e.currentTarget.style.borderColor = "#a9bba9";
              e.currentTarget.style.color = "#285d46";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "transparent";
              e.currentTarget.style.borderColor = "#dce3dc";
              e.currentTarget.style.color = "#64736a";
            }}
          >
            Skip for now
          </button>
        </form>
      </div>
    </div>
  );

}


function AuthScreen({mode,setMode,onSubmit,busy,error}) {
  const [form,setForm]=useState({name:"",email:"",password:""});
  const update=(k,v)=>setForm(x=>({...x,[k]:v}));
  return <div className="auth-shell"><div className="auth-left"><div className="brand"><div className="brand-mark"><Leaf size={21}/></div><div><strong>reuse<span>campus</span></strong><small>THE CAMPUS MARKETPLACE</small></div></div><div className="auth-hero"><div className="eyebrow"><span/> A BETTER WAY TO SHARE ON CAMPUS</div><h1>Good finds.<br/><i>Second lives.</i></h1><p>Find what you need, pass on what you don't. A little reuse goes a long way.</p><div className="auth-art"><span>📚</span><span>🧮</span><span>💡</span><span>🌱</span></div><div className="auth-foot">BUY LESS · WASTE LESS · SHARE MORE</div></div></div>
    <div className="auth-right"><form className="auth-card" onSubmit={e=>{e.preventDefault();onSubmit(mode==="login"?{email:form.email,password:form.password}:{name:form.name,email:form.email,password:form.password});}}>
      <div className="eyebrow muted">SRM AP STUDENT COMMUNITY</div><h2>{mode==="login"?"Welcome back.":"Create your account."}</h2><p>{mode==="login"?"Sign in to continue to your campus marketplace.":"Join your campus community and give useful things a second life."}</p>
      {mode==="register"&&<label className="field"><span>Full name</span><div className="auth-input"><User size={17}/><input required minLength="2" maxLength="60" value={form.name} onChange={e=>update("name",e.target.value)} placeholder="Your name"/></div></label>}
      <label className="field"><span>Email address</span><div className="auth-input"><Mail size={17}/><input required type="email" value={form.email} onChange={e=>update("email",e.target.value)} placeholder="you@example.com"/></div></label>
      <label className="field"><span>Password</span><div className="auth-input"><LockKeyhole size={17}/><input required type="password" minLength={mode==="register"?8:1} value={form.password} onChange={e=>update("password",e.target.value)} placeholder={mode==="register"?"At least 8 characters":"Your password"}/></div></label>
      {error&&<div className="auth-error">{error}</div>}
      <button className="primary-button auth-submit" disabled={busy}>{busy?"Please wait…":mode==="login"?"Sign in":"Create account"} <ArrowUpRight size={16}/></button>
      <div className="auth-switch">{mode==="login"?"New to ReUse Campus?":"Already have an account?"} <button type="button" onClick={()=>setMode(mode==="login"?"register":"login")}>{mode==="login"?"Create account":"Sign in"}</button></div>
      <div className="auth-security"><LockKeyhole size={14}/> Passwords are securely hashed. Your account data is stored on the project database.</div>
    </form></div></div>;
}


function Explore({
  query, setQuery,
  category, setCategory,
  mode, setMode,
  sort, setSort,
  filtered,
  onSelect,
  onCreate,
  isFavorite,
  onToggleFavorite,
  onSaveSearch,
  listingDensity = "comfortable",
  listingLayout = "grid",
}) {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span /> A BETTER WAY TO SHARE ON CAMPUS
          </div>
          <h1>Good finds.<br /><i>Second lives.</i></h1>
          <p>
            Find what you need, pass on what you don't.<br />
            A little reuse goes a long way.
          </p>
          <button className="primary-button" onClick={onCreate}>
            <Plus size={17} /> List an item
          </button>
        </div>

        <div className="hero-art">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-sticker sticker-book">📚</div>
          <div className="hero-sticker sticker-lamp">💡</div>
          <div className="hero-sticker sticker-plant">🌱</div>
          <div className="hero-note">
            <span>PASS IT ON</span>
            <strong>Reuse is<br />the new cool.</strong>
          </div>
          <div className="hero-sun">✳</div>
        </div>

        <div className="hero-foot">
          <span>01 — DISCOVER</span>
          <span>BUY LESS · WASTE LESS · SHARE MORE</span>
        </div>
      </section>

      <section className="stats-strip">
        <div><strong>4</strong><span>ways to reuse</span></div>
        <div><strong>1</strong><span>campus community</span></div>
        <div><strong>∞</strong><span>second chances</span></div>
        <div className="stats-note">
          <Leaf size={16} /> Better for your wallet, kinder to the planet.
        </div>
      </section>

      <section className="market-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow muted">THE COMMUNITY MARKETPLACE</div>
            <h2>Find your next <i>good thing.</i></h2>
            <p>Useful things, looking for a new home.</p>
          </div>
          <div className="result-count">
            {filtered.length} items <span>to explore</span>
          </div>
        </div>

        <div className="search-row">
          <div className="search-box">
            <Search size={18} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search books, calculators, essentials..."
            />
            {query && (
              <button
                className="clear-search"
                onClick={() => setQuery("")}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <label className="sort-select">
            <SlidersHorizontal size={16} />
            <select value={sort} onChange={e => setSort(e.target.value)}>
              <option value="recent">Most recent</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
            </select>
          </label>
        </div>

        <div className="filter-row">
          <div className="category-pills">
            {categories.map(c => (
              <button
                key={c}
                className={category === c ? "selected" : ""}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="mode-pills">
            {modes.map(m => (
              <button
                key={m}
                className={mode === m ? "selected" : ""}
                onClick={() => setMode(m)}
              >
                {m === "All ways to reuse" ? "All" : m}
              </button>
            ))}
          </div>
        </div>

        {(query.trim() ||
          category !== "All items" ||
          mode !== "All ways to reuse") && (
          <div className="save-search-row">
            <button
              type="button"
              className="secondary-button"
              onClick={onSaveSearch}
            >
              <Bookmark size={16} />
              Save this search
            </button>
          </div>
        )}

        {filtered.length ? (
          <div
            className={`item-grid ${
              listingLayout === "list" ? "layout-list" : ""
            } ${
              listingDensity === "compact" ? "density-compact" : ""
            }`}
          >
            {filtered.map(item => (
              <ItemCard
                key={item.id}
                item={item}
                onClick={() => onSelect(item)}
                isFavorite={isFavorite(item)}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div>🔎</div>
            <h3>No items found</h3>
            <p>Try another search or clear some filters.</p>
            <button
              className="secondary-button"
              onClick={() => {
                setQuery("");
                setCategory("All items");
                setMode("All ways to reuse");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>
    </>
  );
}


function ItemCard({
  item,
  onClick,
  isFavorite = false,
  onToggleFavorite
}) {
  const ModeIcon = ({
    Sell: ShoppingBag,
    Exchange: ArrowLeftRight,
    Donate: HandHeart,
    Borrow: Clock3
  })[item.mode] || Package;

  return (
    <div className="item-card" onClick={onClick}>
      <div className={`item-visual ${item.tone}`}>
        {item.imageUrl ? (
          <img
            className="item-photo"
            src={`${API}${item.imageUrl}`}
            alt={item.title}
          />
        ) : (
          <span className="item-emoji">{emojiFor(item)}</span>
        )}

        <span className={`mode-tag mode-${item.mode.toLowerCase()}`}>
          <ModeIcon size={12} />
          {item.mode}
        </span>

        <span className="condition-tag">{item.condition}</span>

        {onToggleFavorite && (
          <button
            type="button"
            className={`favorite-button ${isFavorite ? "favorited" : ""}`}
            title={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
            aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item);
            }}
          >
            <Heart size={18} fill={isFavorite ? "currentColor" : "none"} />
          </button>
        )}
      </div>

      <div className="item-info">
        <div className="item-category">{item.category}</div>
        <h3>{item.title}</h3>

        <div className="item-bottom">
          <strong>{money(item.price)}</strong>
          <span>{item.posted}</span>
        </div>

        <div className="item-owner">
          <span className="avatar avatar-tiny">{item.initials}</span>
          {item.owner}
          <span className="owner-location">
            <MapPin size={11} />
            {(item.location || "Campus").split("·")[0].trim()}
          </span>
        </div>
      </div>

      <span className="card-arrow">
        <ArrowUpRight size={17} />
      </span>
    </div>
  );
}

function MyListings({items,onCreate,onDelete,onEdit,onSelect}) {
  return <section className="page-section"><div className="page-title-row"><div><div className="eyebrow muted">YOUR CONTRIBUTION</div><h1>My <i>listings.</i></h1><p>Keep track of the useful things you've passed on.</p></div><button className="primary-button" onClick={onCreate}><Plus size={17}/> Add a listing</button></div>{items.length?<div className="item-grid">{items.map(item=><div className="listing-wrap" key={item.id}><ItemCard item={item} onClick={()=>onSelect(item)}/><div className="listing-actions"><button className="text-button" onClick={()=>onEdit(item)}>Edit</button><button className="delete-listing" onClick={()=>onDelete(item.id)}><X size={14}/> Remove listing</button></div></div>)}</div>:<div className="empty-state"><div>📦</div><h3>Your shelf is waiting</h3><p>List something you no longer need and give it a second life.</p><button className="primary-button" onClick={onCreate}><Plus size={17}/> List your first item</button></div>}</section>;
}


function Wishlist({items,onSelect,onToggleFavorite}) {
  return (
    <section className="page-section">
      <div className="page-title-row">
        <div>
          <div className="eyebrow muted">YOUR SAVED FINDS</div>
          <h1>My <i>wishlist.</i></h1>
          <p>Items you've saved for another day.</p>
        </div>
      </div>

      {items.length > 0 ? (
        <div className="item-grid">
          {items.map(item => (
            <ItemCard
              key={item.id}
              item={item}
              onClick={() => onSelect(item)}
              isFavorite={true}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div>♡</div>
          <h3>Your wishlist is empty</h3>
          <p>Tap the heart on any listing to save it here.</p>
        </div>
      )}
    </section>
  );
}


function SavedSearchesPage({ searches, onApply, onDelete, onEdit }) {
  if (!searches.length) {
    return (
      <div className="saved-search-empty">
        <div className="saved-search-empty-icon">
          <Bookmark size={28} />
        </div>
        <h3>No saved searches yet</h3>
        <p>
          Find something you're looking for in Explore
          and save your filters for next time.
        </p>
      </div>
    );
  }

  return (
    <section className="saved-searches-page">
      <div className="saved-searches-heading">
        <div>
          <div className="eyebrow muted">YOUR PERSONAL SHORTCUTS</div>
          <h2>Saved <i>searches.</i></h2>
          <p>Pick up where you left off.</p>
        </div>

        <div className="saved-search-count">
          <strong>{searches.length}</strong>
          <span>{searches.length === 1 ? "saved search" : "saved searches"}</span>
        </div>
      </div>

      <div className="saved-search-grid">
        {searches.map(search => (
          <article className="saved-search-card" key={search.id}>
            <div className="saved-search-card-top">
              <div className="saved-search-card-icon">
                <Bookmark size={19} />
              </div>

              <div className="saved-search-card-actions">
                <button
                  className="saved-search-edit"
                  onClick={() => onEdit(search)}
                  title="Edit saved search"
                  aria-label={`Edit ${search.name}`}
                >
                  <Pencil size={17} />
                </button>

                <button
                  className="saved-search-delete"
                  onClick={() => onDelete(search.id)}
                  title="Delete saved search"
                  aria-label={`Delete ${search.name}`}
                >
                  <Trash2 size={17} />
                </button>
              </div>

            </div>

            <h3>{search.name}</h3>

            <div className="saved-search-keyword">
              <Search size={14} />
              <span>{search.query || "All keywords"}</span>
            </div>

            <div className="saved-search-tags">
              <span>{search.category}</span>
              <span>{search.mode}</span>
            </div>

            <div className="saved-search-card-footer">
              <button
                className="primary-button"
                onClick={() => onApply(search)}
              >
                Apply search
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}


const PICKUP_LOCATIONS = [
  "SR Block",
  "CV Raman Block",
  "Vikram Sarabhai Block",
  "JC Bose",
  "Food Court",
  "Flag Area",
  "Library",
  "Ganga-A Hostel",
  "Ganga-B Hostel",
  "Vedavathi Hostel",
  "Saraswathi Hostel",
  "Krishna Hostel",
  "Kaveri Hostel",
  "Yamuna Hostel",
  "Godavari Hostel",
  "Narmada Hostel"
];



function MyRequests({ requests, onChange, userId, token, notify, onRequestsRefresh,  preferredPickup }) {
  const [reviewedIds, setReviewedIds] = useState([]);
  const [reviewStatusLoading, setReviewStatusLoading] = useState(true);
  const [reviewForms, setReviewForms] = useState({});
  const [submittingId, setSubmittingId] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [skippedReviewIds, setSkippedReviewIds] = useState([]);

  const [pickupForms, setPickupForms] = useState({});
  const [pickupFormOpen, setPickupFormOpen] = useState({});
  const [pickupBusyId, setPickupBusyId] = useState("");
  const [pickupError, setPickupError] = useState("");


  const refreshRequests = async () => {
    try {
      const data = await api("/api/requests", { token });
      onRequestsRefresh(data);
    } catch (error) {
      console.error("Could not refresh requests:", error);
    }
  };

  useEffect(() => {
    const refresh = async () => {
      try {
        const data = await api("/api/requests", { token });
        onRequestsRefresh(data);
      } catch (error) {
        console.error("Could not refresh requests:", error);
      }
    };

    refresh();

    const intervalId = setInterval(refresh, 5000);

    return () => clearInterval(intervalId);
  }, [token, onRequestsRefresh]);




  const sentRows = (requests.sent || []).map(r => ({
    ...r,
    direction: "Sent"
  }));

  const receivedRows = (requests.received || []).map(r => ({
    ...r,
    direction: "Received"
  }));

  const rows = [...sentRows, ...receivedRows];

  const formatDate = date =>
    date
      ? new Date(date).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        })
      : "Not set";

  const isOverdue = r =>
    r.type === "BORROW" &&
    r.status === "APPROVED" &&
    r.dueDate &&
    new Date(r.dueDate) < new Date();

  
const completedRequests = (requests.sent || []).filter(
  r => ["COMPLETED", "RETURNED"].includes(r.status)
);

const reviewLookupKey = completedRequests
  .map(r => `${r.id}:${r.ownerId || r.owner?.id || ""}`)
  .sort()
  .join("|");

useEffect(() => {
  let cancelled = false;

  const completed = (requests.sent || []).filter(
    r => ["COMPLETED", "RETURNED"].includes(r.status)
  );

  const sellerIds = [
    ...new Set(
      completed
        .map(r => r.ownerId || r.owner?.id)
        .filter(Boolean)
    )
  ];

  if (!sellerIds.length) {
    setReviewedIds([]);
    setReviewStatusLoading(false);
    return;
  }

  setReviewStatusLoading(true);

  Promise.all(
    sellerIds.map(sellerId =>
      api(`/api/reviews/seller/${sellerId}`, { token })
    )
  )
    .then(results => {
      if (cancelled) return;

      const ids = results.flatMap(result =>
        (result.reviews || []).map(review => review.requestId)
      );

      setReviewedIds(ids);
    })
    .catch(error => {
      console.error("Could not load reviews:", error);
    })
    .finally(() => {
      if (!cancelled) {
        setReviewStatusLoading(false);
      }
    });

  return () => {
    cancelled = true;
  };
}, [reviewLookupKey, token]);


  const submitReview = async requestId => {
    const form = reviewForms[requestId] || {
      rating: 5,
      comment: ""
    };

    if (!form.rating) {
      setReviewError("Please select a star rating.");
      return;
    }

    setSubmittingId(requestId);
    setReviewError("");

    try {
      await api(`/api/reviews/${requestId}`, {
        method: "POST",
        token,
        body: JSON.stringify({
          rating: form.rating,
          comment: form.comment
        })
      });

      setReviewedIds(prev => [...prev, requestId]);
      notify("Review submitted successfully.");
    } catch (error) {
      setReviewError(error.message);
    } finally {
      setSubmittingId("");
    }
  };



const updatePickupForm = (requestId, changes) => {
  setPickupForms(prev => {
    const existing = prev[requestId];

    const defaultLocation =
      preferredPickup === "Other"
        ? "__OTHER__"
        : PICKUP_LOCATIONS.includes(preferredPickup)
          ? preferredPickup
          : PICKUP_LOCATIONS[0];

    return {
      ...prev,
      [requestId]: {
        location: defaultLocation,
        customLocation: "",
        dateTime: "",
        message: "",
        ...existing,
        ...changes,
      },
    };
  });
};


const submitPickupProposal = async requestId => {
  const form = pickupForms[requestId] || {};
  const location =
    form.location === "__OTHER__"
      ? form.customLocation?.trim()
      : form.location;

  if (!location || location.length < 2) {
    setPickupError("Please enter a valid pickup location.");
    return;
  }

  if (!form.dateTime) {
    setPickupError("Please select a pickup date and time.");
    return;
  }

  if (!form.message?.trim()) {
    setPickupError("Please add a short message.");
    return;
  }

  const dateTime = new Date(form.dateTime);

  if (Number.isNaN(dateTime.getTime()) || dateTime <= new Date()) {
    setPickupError("Pickup date and time must be in the future.");
    return;
  }

  setPickupBusyId(requestId);
  setPickupError("");

  try {
    const result = await api(
      `/api/requests/${requestId}/pickup/proposals`,
      {
        method: "POST",
        token,
        body: JSON.stringify({
          location,
          dateTime: dateTime.toISOString(),
          message: form.message.trim()
        })
      }
    );

    await refreshRequests();

    setPickupFormOpen(prev => ({
      ...prev,
      [requestId]: false
    }));

    setPickupForms(prev => ({
      ...prev,
      [requestId]: {
        location:
          preferredPickup === "Other"
            ? "__OTHER__"
            : PICKUP_LOCATIONS.includes(preferredPickup)
              ? preferredPickup
              : PICKUP_LOCATIONS[0],
        customLocation: "",
        dateTime: "",
        message: ""
      }
    }));

    notify("Pickup proposal sent successfully.");
  } catch (error) {
    setPickupError(error.message);
  } finally {
    setPickupBusyId("");
  }
};


const acceptPickupProposal = async (requestId, proposalId) => {
  setPickupBusyId(requestId);
  setPickupError("");

  try {
    await api(
      `/api/requests/${requestId}/pickup/proposals/${proposalId}/accept`,
      {
        method: "PATCH",
        token
      }
    );

    await refreshRequests();

    notify("Pickup proposal accepted.");
  } catch (error) {
    setPickupError(error.message);
  } finally {
    setPickupBusyId("");
  }
};



const confirmPickupHandover = async requestId => {
  setPickupBusyId(requestId);
  setPickupError("");

  try {
    const result = await api(
      `/api/requests/${requestId}/pickup/confirm-handover`,
      {
        method: "PATCH",
        token
      }
    );

    await refreshRequests();

    notify(
      result.request.pickupStatus === "COMPLETED"
        ? "Both parties confirmed the handover!"
        : "Your handover confirmation has been recorded."
    );
  } catch (error) {
    setPickupError(error.message);
  } finally {
    setPickupBusyId("");
  }
};




  return (
    <section className="page-section">
      <div className="eyebrow muted">KEEP THINGS MOVING</div>
      <h1>My <i>requests.</i></h1>
      <p className="page-subtitle">
        Track requests you've sent and requests for your listings.
      </p>

      {reviewError && (
        <div className="inline-error">
          {reviewError}
          <button onClick={() => setReviewError("")}>
            <X size={14}/>
          </button>
        </div>
      )}
      {pickupError && (
        <div className="inline-error">
          {pickupError}
          <button onClick={() => setPickupError("")}>
            <X size={14} />
          </button>
        </div>
      )}

      {rows.length ? (
        <div className="request-list">
          {rows.map(r => {
            const borrow = r.type === "BORROW";
            const overdue = isOverdue(r);

            const pickupForm = pickupForms[r.id] || {
              location: PICKUP_LOCATIONS[0],
              customLocation: "",
              dateTime: "",
              message: ""
            };

            const proposals = r.pickupProposals || [];
            const latestProposal = proposals[proposals.length - 1];

            const pickupConfirmed = r.pickupStatus === "CONFIRMED";
            const pickupCompleted = r.pickupStatus === "COMPLETED";

            const buyerConfirmed = Boolean(r.buyerHandoverConfirmedAt);
            const sellerConfirmed = Boolean(r.sellerHandoverConfirmedAt);

            const myHandoverConfirmed =
              r.direction === "Sent" ? buyerConfirmed : sellerConfirmed;

            const canReview =
              r.direction === "Sent" &&
              ["COMPLETED", "RETURNED"].includes(r.status);

            const alreadyReviewed = reviewedIds.includes(r.id);
            const form = reviewForms[r.id] || {
              rating: 5,
              comment: ""
            };

            return (
              <div
                className="request-row"
                key={`${r.direction}-${r.id}`}
              >
                <div className="request-icon">↗</div>

                <div className="request-main">
                  <strong>{r.item?.title || "Item"}</strong>

                  <span>
                    {r.direction} · {modeFromApi(r.type)} ·
                    {r.direction === "Sent"
                      ? ` Owner: ${r.owner?.name || "Student"}`
                      : ` From: ${r.requester?.name || "Student"}`}
                    {" · "}
                    {formatDate(r.createdAt)}
                  </span>

                  {borrow && (
                    <span className="borrow-due-date">
                      Return by: <strong>{formatDate(r.dueDate)}</strong>
                    </span>
                  )}

                  {borrow && r.returnRequestedAt && (
                    <span className="borrow-due-date">
                      Return requested: {formatDate(r.returnRequestedAt)}
                    </span>
                  )}

                  {overdue && (
                    <span className="overdue-label">
                      Overdue — return date has passed
                    </span>
                  )}

                  {r.returnedAt && (
                    <span className="borrow-due-date">
                      Return confirmed: {formatDate(r.returnedAt)}
                    </span>
                  )}

                  {r.status === "APPROVED" && (
                    <div className="pickup-card">
                      <div className="pickup-card-heading">
                        <strong>📍 Campus pickup</strong>

                        <span className={`status status-${(r.pickupStatus || "NOT_SCHEDULED").toLowerCase()}`}>
                          {(r.pickupStatus || "NOT_SCHEDULED").replaceAll("_", " ")}
                        </span>
                      </div>

                      {proposals.length > 0 && (
                        <div className="pickup-history">
                          <strong>Proposal history</strong>

                          {proposals.map(proposal => {
                            const isMyProposal = proposal.proposedById === userId;
                            const isLatest = proposal.id === latestProposal?.id;

                            return (
                              <div className="pickup-proposal" key={proposal.id}>
                                <div className="pickup-proposal-heading">
                                  <strong>
                                    {isMyProposal ? "You" : proposal.proposedBy?.name || "Other person"}
                                  </strong>

                                  <span className={`status status-${proposal.status.toLowerCase()}`}>
                                    {proposal.status.replaceAll("_", " ")}
                                  </span>
                                </div>

                                <div className="pickup-details">
                                  <span>
                                    <strong>Location:</strong> {proposal.location}
                                  </span>

                                  <span>
                                    <strong>Date:</strong>{" "}
                                    {new Date(proposal.dateTime).toLocaleDateString("en-IN", {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric"
                                    })}
                                  </span>

                                  <span>
                                    <strong>Time:</strong>{" "}
                                    {new Date(proposal.dateTime).toLocaleTimeString("en-IN", {
                                      hour: "numeric",
                                      minute: "2-digit"
                                    })}
                                  </span>

                                  <span>
                                    <strong>Message:</strong> {proposal.message}
                                  </span>
                                </div>

                                <small>
                                  Proposed on {new Date(proposal.createdAt).toLocaleString("en-IN")}
                                </small>

                                {isLatest &&
                                  proposal.status === "PENDING" &&
                                  !isMyProposal && (
                                    <button
                                      type="button"
                                      className="primary-button"
                                      disabled={pickupBusyId === r.id}
                                      onClick={() => acceptPickupProposal(r.id, proposal.id)}
                                    >
                                      {pickupBusyId === r.id
                                        ? "Accepting..."
                                        : "Accept this proposal"}
                                    </button>
                                  )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {!pickupCompleted && (
                        <>
                          {r.pickupStatus === "NOT_SCHEDULED" && (
                            <p className="pickup-hint">
                              Arrange a campus meeting to exchange this item.
                            </p>
                          )}

                          {latestProposal?.status === "PENDING" && (
                            <p className="pickup-hint">
                              {latestProposal.proposedById === userId
                                ? "Waiting for the other person to respond."
                                : "You can accept this proposal or suggest different arrangements."}
                            </p>
                          )}

                          {pickupConfirmed && (
                            <div className="pickup-confirmations">
                              <span>
                                Buyer: {buyerConfirmed ? "✓ Confirmed" : "Waiting"}
                              </span>

                              <span>
                                Seller: {sellerConfirmed ? "✓ Confirmed" : "Waiting"}
                              </span>
                            </div>
                          )}

                          <button
                            type="button"
                            className="text-button"
                            onClick={() => {
                              const isOpening = !pickupFormOpen[r.id];

                              if (isOpening) {
                                setPickupForms(prev => ({
                                  ...prev,
                                  [r.id]: prev[r.id] || {
                                    location:
                                      preferredPickup === "Other"
                                        ? "__OTHER__"
                                        : PICKUP_LOCATIONS.includes(preferredPickup)
                                          ? preferredPickup
                                          : PICKUP_LOCATIONS[0],
                                    customLocation: "",
                                    dateTime: "",
                                    message: "",
                                  },
                                }));
                              }

                              setPickupFormOpen(prev => ({
                                ...prev,
                                [r.id]: isOpening,
                              }));
                            }}
                          >
                            {pickupFormOpen[r.id]
                              ? "Close form"
                              : proposals.length === 0
                                ? "Arrange pickup"
                                : "Suggest different arrangements"}
                          </button>

                          {pickupFormOpen[r.id] && (
                            <div className="pickup-form">
                              <strong>
                                {proposals.length === 0
                                  ? "Propose pickup arrangements"
                                  : "Send a new proposal"}
                              </strong>

                              <label>Pickup location</label>

                              <select
                                value={pickupForm.location}
                                onChange={e =>
                                  updatePickupForm(r.id, {
                                    location: e.target.value
                                  })
                                }
                              >
                                {PICKUP_LOCATIONS.map(location => (
                                  <option key={location} value={location}>
                                    {location}
                                  </option>
                                ))}

                                <option value="__OTHER__">Other location</option>
                              </select>

                              {pickupForm.location === "__OTHER__" && (
                                <>
                                  <label>Enter custom location</label>

                                  <input
                                    type="text"
                                    maxLength={120}
                                    placeholder="Enter a campus meeting point"
                                    value={pickupForm.customLocation}
                                    onChange={e =>
                                      updatePickupForm(r.id, {
                                        customLocation: e.target.value
                                      })
                                    }
                                  />
                                </>
                              )}

                              <label>Pickup date and time</label>

                              <input
                                type="datetime-local"
                                value={pickupForm.dateTime}
                                onChange={e =>
                                  updatePickupForm(r.id, {
                                    dateTime: e.target.value
                                  })
                                }
                              />

                              <label>Message</label>

                              <textarea
                                className="pickup-message"
                                maxLength={300}
                                rows={3}
                                placeholder="Suggest a meeting time or share any details..."
                                value={pickupForm.message}
                                onChange={e =>
                                  updatePickupForm(r.id, {
                                    message: e.target.value
                                  })
                                }
                              />

                              <small>{pickupForm.message.length}/300 characters</small>

                              <button
                                type="button"
                                className="primary-button"
                                disabled={pickupBusyId === r.id}
                                onClick={() => submitPickupProposal(r.id)}
                              >
                                {pickupBusyId === r.id
                                  ? "Sending..."
                                  : "Send pickup proposal"}
                              </button>
                            </div>
                          )}

                          {pickupConfirmed && !myHandoverConfirmed && (
                            <button
                              type="button"
                              className="primary-button"
                              disabled={pickupBusyId === r.id}
                              onClick={() => confirmPickupHandover(r.id)}
                            >
                              {pickupBusyId === r.id
                                ? "Confirming..."
                                : "Confirm physical handover"}
                            </button>
                          )}

                          {myHandoverConfirmed && (
                            <p className="pickup-hint">
                              ✓ You have confirmed the physical handover.
                            </p>
                          )}
                        </>
                      )}

                      {pickupCompleted && (
                        <p className="pickup-completed">
                          ✓ Both parties confirmed the physical handover.
                        </p>
                      )}
                    </div>
                  )}

                </div>

                <span className={`status status-${r.status.toLowerCase()}`}>
                  {r.status.replaceAll("_", " ")}
                </span>

                {r.direction === "Sent" && r.status === "PENDING" && (
                  <button
                    className="text-button"
                    onClick={() => onChange(r.id, "CANCELLED")}
                  >
                    Cancel request
                  </button>
                )}

                {r.direction === "Received" && r.status === "PENDING" && (
                  <>
                    <button
                      className="text-button"
                      onClick={() => onChange(r.id, "APPROVED")}
                    >
                      Accept request
                    </button>

                    <button
                      className="text-button"
                      onClick={() => onChange(r.id, "REJECTED")}
                    >
                      Reject
                    </button>
                  </>
                )}

                {borrow &&
                  r.direction === "Sent" &&
                  r.status === "APPROVED" && (
                    <button
                      className="text-button"
                      onClick={() => onChange(r.id, "RETURN_REQUESTED")}
                    >
                      I've returned it
                    </button>
                  )}

                {borrow &&
                  r.direction === "Received" &&
                  r.status === "RETURN_REQUESTED" && (
                    <button
                      className="text-button"
                      onClick={() => onChange(r.id, "RETURNED")}
                    >
                      Confirm return
                    </button>
                  )}

                {!borrow &&
                  r.direction === "Received" &&
                  r.status === "APPROVED" &&
                  r.pickupStatus === "COMPLETED" && (
                    <button
                      className="text-button"
                      onClick={() => onChange(r.id, "COMPLETED")}
                    >
                      Mark transaction completed
                    </button>
                )}

                {canReview &&
                  !reviewStatusLoading &&
                  !alreadyReviewed &&
                  !skippedReviewIds.includes(r.id) && (
                    <div className="review-form">
                      <strong>Rate your experience</strong>

                      <div className="review-stars">
                        {[1, 2, 3, 4, 5].map(star => (
                          <button
                            type="button"
                            key={star}
                            className={star <= form.rating ? "star active" : "star"}
                            aria-label={`${star} star${star > 1 ? "s" : ""}`}
                            aria-pressed={star === form.rating}
                            onClick={() =>
                              setReviewForms(prev => ({
                                ...prev,
                                [r.id]: { ...form, rating: star }
                              }))
                            }
                          >
                            ★
                          </button>
                        ))}
                      </div>

                      <textarea
                        maxLength={500}
                        placeholder="Share your experience (optional)"
                        value={form.comment}
                        onChange={e =>
                          setReviewForms(prev => ({
                            ...prev,
                            [r.id]: {
                              ...form,
                              comment: e.target.value
                            }
                          }))
                        }
                      />

                      <div className="review-actions">
                        <button
                          type="button"
                          className="review-skip-button"
                          disabled={submittingId === r.id}
                          onClick={() =>
                            setSkippedReviewIds(prev => [...prev, r.id])
                          }
                        >
                          Skip
                        </button>

                        <button
                          className="primary-button"
                          disabled={submittingId === r.id}
                          onClick={() => submitReview(r.id)}
                        >
                          {submittingId === r.id ? "Submitting..." : "Submit review"}
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <div>🧾</div>
          <h3>No requests yet</h3>
          <p>
            When you request an item or someone requests yours,
            it will appear here.
          </p>
        </div>
      )}
    </section>
  );
}



function Dashboard({items,requests,data}) {
  const rows=data?.byMode||[];
  return <section className="page-section"><div className="eyebrow muted">A LITTLE GOOD GOES A LONG WAY</div><h1>Campus <i>impact.</i></h1><p className="page-subtitle">Live activity from the ReUse Campus database.</p><div className="dashboard-stats"><div><span>Total listings</span><strong>{data?.totalListings??items.length}</strong><small>Across the marketplace</small></div><div><span>Available items</span><strong>{data?.availableItems??0}</strong><small>Ready for a new owner</small></div><div><span>Your listings</span><strong>{data?.myListings??0}</strong><small>Items you've added</small></div><div><span>Pending requests</span><strong>{data?.pendingRequests??0}</strong><small>Waiting for a response</small></div></div><div className="dashboard-bottom"><div className="dash-panel"><div className="panel-title">Ways to reuse <span>LIVE DATA</span></div>{["SELL","EXCHANGE","DONATE","BORROW"].map(m=>{const n=rows.find(x=>x.mode===m)?.count||0;const total=rows.reduce((a,x)=>a+x.count,0)||1;return <div className="bar-row" key={m}><span>{modeFromApi(m)}</span><div className="bar-track"><div className={`bar-fill bar-${m.toLowerCase()}`} style={{width:`${Math.max(4,n/total*100)}%`}}/></div><b>{n}</b></div>})}</div><div className="dash-message"><div className="message-icon"><Leaf size={20}/></div><h3>Every item deserves<br/>a second life.</h3><p>Share something useful today. Someone on campus might be looking for exactly that.</p></div></div></section>;
}




function AdminUserManagement({ token, currentUser, onNotify }) {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalUsers: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const loadUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: "20",
      });

      if (search.trim()) params.set("search", search.trim());
      if (roleFilter) params.set("role", roleFilter);
      if (statusFilter) params.set("status", statusFilter);

      const data = await api(
        `/api/admin/users?${params.toString()}`,
        { token }
      );

      setUsers(data.users || []);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [search, roleFilter, statusFilter, pagination.page]);

  const openUserDetails = async (userId) => {
    try {
      setDetailLoading(true);
      const data = await api(`/api/admin/users/${userId}`, { token });
      setSelectedUser(data.user);
    } catch (err) {
      onNotify(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSuspension = async (target) => {
    const nextStatus = !target.isSuspended;

    if (target.id === currentUser.id && nextStatus) {
      onNotify("You cannot suspend your own account.");
      return;
    }

    let reason = "";

    if (nextStatus) {
      reason = window.prompt(
        `Enter a reason for suspending ${target.name}:`
      );

      if (reason === null) return;

      if (reason.trim().length > 500) {
        onNotify("Reason must be 500 characters or fewer.");
        return;
      }

      if (!window.confirm(`Suspend ${target.name}'s account?`)) return;
    } else {
      if (!window.confirm(`Reactivate ${target.name}'s account?`)) return;
    }

    try {
      setActionLoading(true);

      await api(`/api/admin/users/${target.id}/suspension`, {
        method: "PATCH",
        token,
        body: JSON.stringify({
          isSuspended: nextStatus,
          ...(nextStatus ? { reason: reason.trim() } : {}),
        }),
      });

      onNotify(
        nextStatus
          ? "Account suspended successfully."
          : "Account reactivated successfully."
      );

      await loadUsers();
      await openUserDetails(target.id);
    } catch (err) {
      onNotify(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async (target) => {
    if (target.id === currentUser.id) {
      onNotify("You cannot delete your own admin account here.");
      return;
    }

    const confirmation = window.prompt(
      `Permanently delete ${target.name} (${target.email})?

Type DELETE to confirm. This cannot be undone.`
    );
    if (confirmation !== "DELETE") return;

    try {
      setActionLoading(true);
      await api(`/api/admin/users/${target.id}`, {
        method: "DELETE",
        token,
      });
      setSelectedUser(null);
      onNotify(`${target.name}'s account was permanently deleted.`);
      await loadUsers();
    } catch (err) {
      onNotify(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRoleChange = async (target) => {
    const nextRole = target.role === "ADMIN" ? "STUDENT" : "ADMIN";

    if (target.id === currentUser.id && nextRole !== "ADMIN") {
      onNotify("You cannot demote your own admin account.");
      return;
    }

    const confirmed = window.confirm(
      `Change ${target.name}'s role from ${target.role} to ${nextRole}?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);

      await api(`/api/admin/users/${target.id}/role`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ role: nextRole }),
      });

      onNotify(`User role updated to ${nextRole}.`);

      await loadUsers();
      await openUserDetails(target.id);
    } catch (err) {
      onNotify(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const cardStyle = {
    background: "var(--panel, #fff)",
    border: "1px solid var(--border, #e8e8e2)",
    borderRadius: "12px",
    padding: "14px",
    minWidth: 0,
  };

  const buttonStyle = {
    padding: "8px 12px",
    borderRadius: "8px",
    border: "1px solid var(--border, #ddd)",
    background: "var(--panel, #fff)",
    color: "inherit",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 600,
    whiteSpace: "nowrap",
  };

  const primaryButtonStyle = {
    ...buttonStyle,
    background: "#315F46",
    color: "#FFFFFF",
    border: "1px solid #315F46",
  };
  const viewButtonStyle = {
    ...buttonStyle,
    background: "var(--admin-soft-card)",
    color: "var(--admin-soft-card-text)",
    border: "1px solid var(--admin-soft-card-border)",
  };

const dangerButtonStyle = {
  ...buttonStyle,
  background: "#FDECEC",
  color: "#B42318",
  border: "1px solid #F5D0D0",
};

  const inputStyle = {
    width: "100%",
    padding: "9px 12px",
    borderRadius: "8px",
    border: "1px solid var(--border, #ddd)",
    background: "var(--bg, #fff)",
    color: "inherit",
    boxSizing: "border-box",
    fontSize: "14px",
    outline: "none",
  };

  const panelTitleStyle = {
    margin: "0 0 12px",
    fontSize: "16px",
    fontWeight: 650,
  };

  return (
    <section
      className="page-section"
      style={{ fontSize: "14px" }}
    >
      {/* Page heading */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        flexWrap: "wrap",
        marginBottom: 22,
      }}>
        <div>
          <p className="eyebrow muted">ADMINISTRATION</p>
          <h2>User Management</h2>
          <p className="muted" style={{
            fontSize: "14px",
            margin: 0,
          }}>
            Manage registered users, roles and account access.
          </p>
        </div>

        <button
          style={buttonStyle}
          onClick={loadUsers}
          disabled={loading}
        >
          <RefreshCw
            size={14}
            style={{ marginRight: 6, verticalAlign: "middle" }}
          />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      {/* Statistics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 12,
          marginBottom: 14,
        }}
      >
        {[
          ["Total users", pagination.totalUsers],
          ["Showing", users.length],
          ["Page", `${pagination.page} / ${pagination.totalPages || 1}`],
        ].map(([label, value]) => (
          <div
            key={label}
            style={{
              ...cardStyle,
              padding: "14px 16px",
              background: "#FFFFFF",
            }}
          >
            <p
              className="muted"
              style={{
                fontSize: "12px",
                margin: "0 0 7px",
              }}
            >
              {label}
            </p>

            <strong
              style={{
                display: "block",
                fontSize: "26px",
                lineHeight: 1.2,
                fontWeight: 650,
                color: "#315F46",
              }}
            >
              {value}
            </strong>
          </div>
        ))}
      </div>

      {/* Search and filters */}
      <div style={{
        ...cardStyle,
        padding: 10,
        display: "flex",
        flexWrap: "wrap",
        gap: 9,
        marginBottom: 14,
      }}>
        <div style={{
          flex: "2 1 220px",
          position: "relative",
        }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: 11,
              top: 11,
              opacity: 0.5,
            }}
          />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
            placeholder="Search by name or email..."
            style={{
              ...inputStyle,
              paddingLeft: 34,
            }}
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPagination((prev) => ({ ...prev, page: 1 }));
          }}
          style={{ ...buttonStyle, minWidth: 110 }}
        >
          <option value="">All roles</option>
          <option value="STUDENT">Students</option>
          <option value="ADMIN">Admins</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPagination((prev) => ({ ...prev, page: 1 }));
          }}
          style={{ ...buttonStyle, minWidth: 120 }}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {error && (
        <div style={{ ...cardStyle, marginBottom: 14 }}>
          <p style={{ color: "#dc2626", marginTop: 0 }}>{error}</p>
          <button style={buttonStyle} onClick={loadUsers}>
            Try again
          </button>
        </div>
      )}

      {/* User list and details */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
        gap: 14,
        alignItems: "start",
      }}>
        {/* Registered users */}
        <div style={cardStyle}>
          <h3 style={panelTitleStyle}>Registered users</h3>

          {loading ? (
            <p className="muted">Loading users...</p>
          ) : users.length === 0 ? (
            <p className="muted">No users found.</p>
          ) : (
            <div>
              {users.map((person) => (
                <div
                  key={person.id}
                  style={{
                    padding: "10px 8px",
                    borderBottom: "1px solid var(--border, #eee)",
                    borderLeft: person.id === selectedUser?.id
                      ? "3px solid var(--admin-soft-card-text)"
                      : "3px solid transparent",
                    background: person.id === selectedUser?.id
                      ? "#F2F5EF"
                      : "transparent",
                    borderRadius: "7px",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div style={{
                    width: 34,
                    height: 34,
                    borderRadius: "50%",
                    background: "var(--surface, #eee)",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                    overflow: "hidden",
                  }}>
                    {person.avatarUrl ? (
                      <img
                        src={person.avatarUrl}
                        alt=""
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    ) : (
                      <UserRound size={18} />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{
                      display: "block",
                      fontSize: "14px",
                      fontWeight: 650,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}>
                      {person.name}
                    </strong>

                    <small className="muted" style={{
                      fontSize: "12px",
                    }}>
                      {person.email}
                    </small>

                    <div style={{
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap",
                      marginTop: 4,
                    }}>
                      <small style={{ fontSize: "12px" }}>
                        {person.role}
                      </small>
                      <small style={{ fontSize: "12px" }}>·</small>
                      <small style={{
                        fontSize: "12px",
                        color: person.isSuspended ? "#dc2626" : "#16a34a",
                      }}>
                        {person.isSuspended ? "Suspended" : "Active"}
                      </small>
                    </div>
                  </div>

                  <button
                    style={viewButtonStyle}
                    onClick={() => openUserDetails(person.id)}
                  >
                    View
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 14,
            gap: 10,
          }}>
            <button
              style={buttonStyle}
              disabled={pagination.page <= 1 || loading}
              onClick={() =>
                setPagination((prev) => ({
                  ...prev,
                  page: prev.page - 1,
                }))
              }
            >
              Previous
            </button>

            <small className="muted" style={{ fontSize: "12px" }}>
              Page {pagination.page} of {pagination.totalPages || 1}
            </small>

            <button
              style={buttonStyle}
              disabled={
                pagination.page >= pagination.totalPages || loading
              }
              onClick={() =>
                setPagination((prev) => ({
                  ...prev,
                  page: prev.page + 1,
                }))
              }
            >
              Next
            </button>
          </div>
        </div>

        {/* User details */}
        <div style={{ ...cardStyle, position: "relative" }}>
          <button
            onClick={() => setSelectedUser(null)}
            title="Close user details"
            aria-label="Close user details"
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              width: 30,
              height: 30,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "8px",
              border: "1px solid #D5E4D5",
              background: "#F4F6F1",
              color: "#315F46",
              cursor: "pointer",
              fontSize: "21px",
              lineHeight: 1,
            }}
          >
            ×
          </button>

          <h3 style={panelTitleStyle}>User details</h3>

          {detailLoading ? (
            <p className="muted">Loading user details...</p>
          ) : !selectedUser ? (
            <div style={{
              padding: "35px 10px",
              textAlign: "center",
            }}>
              <Users size={28} style={{ opacity: 0.4 }} />
              <p className="muted" style={{
                fontSize: "13px",
                marginBottom: 0,
              }}>
                Select a user to view their profile and manage their account.
              </p>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 16 }}>
                <h2 style={{
                  fontSize: "21px",
                  margin: "0 0 4px",
                  fontWeight: 650,
                  color: "#315F46",
                }}>
                  {selectedUser.name}
                </h2>
                <p className="muted" style={{
                  fontSize: "13px",
                  margin: 0,
                }}>
                  {selectedUser.email}
                </p>
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px 14px",
                marginBottom: 16,
              }}>
                {[
                  ["Role", selectedUser.role],
                  ["Account status", selectedUser.isSuspended ? "Suspended" : "Active"],
                  ["Department", selectedUser.department || "—"],
                  ["Study year", selectedUser.studyYear || "—"],
                  ["Phone", selectedUser.phone || "—"],
                  ["Joined", formatDate(selectedUser.createdAt)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <small className="muted" style={{
                      fontSize: "12px",
                    }}>
                      {label}
                    </small>
                    <p style={{
                      margin: "4px 0 0",
                      fontSize: "13px",
                      fontWeight: 550,
                    }}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              {selectedUser.isSuspended && (
                <div style={{
                  padding: 11,
                  borderRadius: 9,
                  background: "rgba(220,38,38,0.08)",
                  marginBottom: 14,
                }}>
                  <strong style={{
                    color: "#dc2626",
                    fontSize: "13px",
                  }}>
                    Suspension information
                  </strong>
                  <p style={{
                    margin: "6px 0",
                    fontSize: "13px",
                  }}>
                    Reason: {selectedUser.suspensionReason || "Not specified"}
                  </p>
                  <small className="muted" style={{ fontSize: "12px" }}>
                    Suspended on: {formatDate(selectedUser.suspendedAt)}
                  </small>
                </div>
              )}

              <h4 style={{
                fontSize: "14px",
                margin: "0 0 10px",
              }}>
                Activity statistics
              </h4>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))",
                gap: 8,
                marginBottom: 17,
              }}>
                {[
                  ["Listings", selectedUser._count?.items],
                  ["Requests sent", selectedUser._count?.sentRequests],
                  ["Requests received", selectedUser._count?.ownedRequests],
                  ["Reviews given", selectedUser._count?.reviewsGiven],
                  ["Reviews received", selectedUser._count?.reviewsReceived],
                  ["Reports made", selectedUser._count?.reportsMade],
                  ["Reports against", selectedUser._count?.reportsAgainst],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    style={{
                      padding: "9px 10px",
                      borderRadius: 8,
                      background: "var(--admin-soft-card)",
                      border: "1px solid var(--admin-soft-card-border)",
                      color: "var(--ink)",
                    }}
                  >
                    <small className="muted" style={{
                      fontSize: "11px",
                    }}>
                      {label}
                    </small>
                    <strong style={{
                      display: "block",
                      fontSize: "21px",
                      marginTop: 4,
                    }}>
                      {value ?? 0}
                    </strong>
                  </div>
                ))}
              </div>

              <h4 style={{
                fontSize: "14px",
                margin: "0 0 10px",
              }}>
                Account actions
              </h4>

              <div style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
              }}>
                <button
                  style={dangerButtonStyle}
                  disabled={actionLoading}
                  onClick={() => handleSuspension(selectedUser)}
                >
                  {selectedUser.isSuspended
                    ? "Reactivate account"
                    : "Suspend account"}
                </button>

                <button
                  style={primaryButtonStyle}
                  disabled={
                    actionLoading ||
                    selectedUser.id === currentUser.id
                  }
                  onClick={() => handleRoleChange(selectedUser)}
                >
                  {selectedUser.role === "ADMIN"
                    ? "Demote to student"
                    : "Promote to admin"}
                </button>

                <button
                  style={dangerButtonStyle}
                  disabled={actionLoading || selectedUser.id === currentUser.id}
                  onClick={() => handleDeleteUser(selectedUser)}
                >
                  Permanently delete user
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}




function AdminReports({ token, onNotify }) {
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalReports: 0,
    totalPages: 0,
  });

  const [statusFilter, setStatusFilter] = useState("");
  const [targetFilter, setTargetFilter] = useState("");
  const [search, setSearch] = useState("");

  const [counts, setCounts] = useState({
    PENDING: 0,
    REVIEWED: 0,
    RESOLVED: 0,
    DISMISSED: 0,
  });

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [draftStatus, setDraftStatus] = useState("PENDING");
  const [adminNote, setAdminNote] = useState("");
  const [reportHistory, setReportHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const cardStyle = {
    background: "var(--panel, #fff)",
    border: "1px solid var(--border, #e5e7eb)",
    borderRadius: 14,
    padding: 14,
  };

  const buttonStyle = {
    padding: "9px 13px",
    borderRadius: 9,
    border: "1px solid var(--border, #ddd)",
    background: "var(--panel, #fff)",
    color: "inherit",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 600,
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const loadReports = async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: "20",
      });

      if (statusFilter) params.set("status", statusFilter);
      if (targetFilter) params.set("target", targetFilter);

      const data = await api(
        `/api/admin/reports?${params.toString()}`,
        { token }
      );

      setReports(data.reports || []);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadCounts = async () => {
    try {
      const statuses = [
        "PENDING",
        "REVIEWED",
        "RESOLVED",
        "DISMISSED",
      ];

      const results = await Promise.all(
        statuses.map((status) =>
          api(
            `/api/admin/reports?status=${status}&limit=1`,
            { token }
          )
        )
      );

      const nextCounts = {};

      statuses.forEach((status, index) => {
        nextCounts[status] =
          results[index].pagination.totalReports;
      });

      setCounts(nextCounts);
    } catch (err) {
      console.error("Could not load report counts:", err);
    }
  };

  useEffect(() => {
    loadReports();
  }, [statusFilter, targetFilter, pagination.page]);

  useEffect(() => {
    loadCounts();
  }, []);

  
  const openReport = async (reportId) => {
    try {
      setDetailLoading(true);
      setHistoryLoading(true);

      const [reportData, historyData] = await Promise.all([
        api(`/api/admin/reports/${reportId}`, { token }),
        api(`/api/admin/reports/${reportId}/history`, { token })
      ]);

      setSelectedReport(reportData.report);
      setDraftStatus(reportData.report.status);
      setAdminNote(reportData.report.adminNote || "");
      setReportHistory(historyData.actions || []);
    } catch (err) {
      onNotify(err.message);
    } finally {
      setDetailLoading(false);
      setHistoryLoading(false);
    }
  };


  const updateReport = async () => {
    if (!selectedReport) return;

    if (adminNote.trim().length > 500) {
      onNotify("Admin note must be 500 characters or fewer.");
      return;
    }

    if (
      ["RESOLVED", "DISMISSED"].includes(draftStatus) &&
      !window.confirm(
        `Are you sure you want to mark this report as ${draftStatus}?`
      )
    ) {
      return;
    }

    try {
      setSaving(true);

      const data = await api(
        `/api/admin/reports/${selectedReport.id}/status`,
        {
          method: "PATCH",
          token,
          body: JSON.stringify({
            status: draftStatus,
            adminNote,
          }),
        }
      );

      // Update the selected report immediately.
      const updatedReport = {
        ...selectedReport,
        ...data.report,
      };

      setSelectedReport(updatedReport);
      const historyData = await api(
        `/api/admin/reports/${selectedReport.id}/history`,
        { token }
      );

      setReportHistory(historyData.actions || []);

      // Update the report list immediately.
      setReports((previous) =>
        previous.map((report) =>
          report.id === updatedReport.id
            ? { ...report, ...updatedReport }
            : report
        )
      );

      onNotify("Report updated successfully.");

      // Refresh the list and counters without refreshing the page.
      await loadReports();
      await loadCounts();
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filteredReports = reports.filter((report) => {
    const term = search.trim().toLowerCase();

    if (!term) return true;

    return [
      report.id,
      report.reason,
      report.description,
      report.reporter?.name,
      report.reporter?.email,
      report.reportedUser?.name,
      report.item?.title,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value).toLowerCase().includes(term)
      );
  });

  const statusColor = (status) => {
    const colors = {
      PENDING: "#d97706",
      REVIEWED: "#2563eb",
      RESOLVED: "#16a34a",
      DISMISSED: "#6b7280",
    };

    return colors[status] || "inherit";
  };

  const inputStyle = {
    width: "100%",
    padding: "9px 12px",
    borderRadius: 9,
    border: "1px solid var(--border, #ddd)",
    background: "var(--bg, #fff)",
    color: "inherit",
    boxSizing: "border-box",
  };

  return (
    <section className="page-section">
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 16,
      }}>
        <div>
          <p className="eyebrow muted">ADMINISTRATION</p>
          <h2 style={{
            fontSize: "26px",
            fontWeight: 650,
            letterSpacing: "-0.5px",
            margin: "8px 0 5px",
          }}>
            Report Management
          </h2>
          <p className="muted">
            Review reports submitted by campus members.
          </p>
        </div>

        <button
          style={buttonStyle}
          onClick={() => {
            loadReports();
            loadCounts();
          }}
          disabled={loading}
        >
          <RefreshCw size={14} style={{ marginRight: 6 }} />
          Refresh
        </button>
      </div>

      {/* Report status statistics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
          marginBottom: 14,
        }}
      >
        {[
          ["Pending", "PENDING"],
          ["Under review", "REVIEWED"],
          ["Resolved", "RESOLVED"],
          ["Dismissed", "DISMISSED"],
        ].map(([label, status]) => (
          <button
            key={status}
            onClick={() => {
              setStatusFilter(
                statusFilter === status ? "" : status
              );
              setPagination((prev) => ({
                ...prev,
                page: 1,
              }));
            }}
            style={{
              ...cardStyle,
              height: 98,
              boxSizing: "border-box",
              padding: "12px 16px",
              background: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              textAlign: "left",
              cursor: "pointer",
              borderColor:
                statusFilter === status
                  ? statusColor(status)
                  : "#E7E8DF",
            }}
          >
            <p
              className="muted"
              style={{
                fontSize: "12px",
                margin: "0 0 7px",
              }}
            >
              {label}
            </p>

            <h2
              style={{
                margin: 0,
                fontSize: 26,
                lineHeight: 1.2,
                color: statusColor(status),
              }}
            >
              {counts[status]}
            </h2>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div
        style={{
          ...cardStyle,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 9,
          marginBottom: 14,
          padding: 8,
          minHeight: 68,
          boxSizing: "border-box",
        }}
      >
        <div style={{ flex: "2 1 220px" }}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reports on this page..."
            style={{ ...inputStyle, height: 42 }}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPagination((prev) => ({
              ...prev,
              page: 1,
            }));
          }}
          style={{ ...buttonStyle, height: 42, boxSizing: "border-box" }}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="REVIEWED">Under review</option>
          <option value="RESOLVED">Resolved</option>
          <option value="DISMISSED">Dismissed</option>
        </select>

        <select
          value={targetFilter}
          onChange={(e) => {
            setTargetFilter(e.target.value);
            setPagination((prev) => ({
              ...prev,
              page: 1,
            }));
          }}
          style={{ ...buttonStyle, height: 42, boxSizing: "border-box" }}
        >
          <option value="">All report types</option>
          <option value="LISTING">Listings</option>
          <option value="USER">Users</option>
        </select>
      </div>

      {error && (
        <div style={{
          ...cardStyle,
          marginBottom: 18,
          color: "#dc2626",
        }}>
          {error}
          <button
            style={{ ...buttonStyle, marginLeft: 12 }}
            onClick={loadReports}
          >
            Retry
          </button>
        </div>
      )}

      {/* Reports list and details */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: 14,
        alignItems: "start",
      }}>
        <div style={{ ...cardStyle, fontSize: 14 }}>
          <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: 17 }}>
            Submitted reports
          </h3>

          {loading ? (
            <p className="muted">Loading reports...</p>
          ) : filteredReports.length === 0 ? (
            <p className="muted">
              No reports found for these filters.
            </p>
          ) : (
            filteredReports.map((report) => (
              <div
                key={report.id}
                style={{
                  padding: "10px 10px",
                  borderBottom: "1px solid var(--border, #eee)",
                  borderLeft:
                    selectedReport?.id === report.id
                      ? "3px solid #315F46"
                      : "3px solid transparent",
                  background:
                    selectedReport?.id === report.id
                      ? "#F2F5EF"
                      : "transparent",
                  borderRadius: 8,
                  marginBottom: 4,
                  transition: "background 0.2s ease",
                }}
              >
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  alignItems: "center",
                }}>
                  <strong>
                    {report.target === "LISTING"
                      ? "Listing report"
                      : "User report"}
                  </strong>

                  <small style={{
                    color: statusColor(report.status),
                    fontWeight: 700,
                  }}>
                    {report.status}
                  </small>
                </div>

                <p style={{ margin: "7px 0 4px" }}>
                  {report.reason.replaceAll("_", " ")}
                </p>

                <small className="muted">
                  {report.item?.title ||
                    report.reportedUser?.name ||
                    "Reported content unavailable"}
                </small>

                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: 10,
                }}>
                  <small className="muted">
                    {formatDate(report.createdAt)}
                  </small>

                  <button
                    style={buttonStyle}
                    onClick={() => openReport(report.id)}
                  >
                    View details
                  </button>
                </div>
              </div>
            ))
          )}

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            marginTop: 16,
          }}>
            <button
              style={buttonStyle}
              disabled={pagination.page <= 1 || loading}
              onClick={() =>
                setPagination((prev) => ({
                  ...prev,
                  page: prev.page - 1,
                }))
              }
            >
              Previous
            </button>

            <small className="muted">
              Page {pagination.page} of {pagination.totalPages || 1}
            </small>

            <button
              style={buttonStyle}
              disabled={
                pagination.page >= pagination.totalPages || loading
              }
              onClick={() =>
                setPagination((prev) => ({
                  ...prev,
                  page: prev.page + 1,
                }))
              }
            >
              Next
            </button>
          </div>

          <small className="muted">
            {pagination.totalReports} total reports
          </small>
        </div>

        {/* Selected report details */}
        <div style={{ ...cardStyle, fontSize: 14, position: "relative" }}>
          {selectedReport && (
          <button
            onClick={() => setSelectedReport(null)}
            title="Close report details"
            aria-label="Close report details"
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              width: 30,
              height: 30,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "8px",
              border: "1px solid #D5E4D5",
              background: "#F4F6F1",
              color: "#315F46",
              cursor: "pointer",
              fontSize: "21px",
              lineHeight: 1,
            }}
          >
            ×
          </button>
        )}
          <h3 style={{ marginTop: 0, marginBottom: 14, fontSize: 17 }}>
            Report details
          </h3>

          {detailLoading ? (
            <p className="muted">Loading report details...</p>
          ) : !selectedReport ? (
            <div style={{
              textAlign: "center",
              padding: "30px 10px",
            }}>
              <Flag size={30} style={{ opacity: 0.4 }} />
              <p className="muted">
                Select a report to investigate and manage it.
              </p>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 14, fontSize: 14 }}>
                <div style={{ marginBottom: 11 }}>
                  <small className="muted" style={{ fontSize: 12 }}>
                    Report ID
                  </small>
                  <p style={{
                    margin: "3px 0 0",
                    fontSize: 14,
                    overflowWrap: "anywhere",
                  }}>
                    {selectedReport.id}
                  </p>
                </div>

                <div style={{ marginBottom: 11 }}>
                  <small className="muted" style={{ fontSize: 12 }}>
                    Submitted
                  </small>
                  <p style={{ margin: "3px 0 0", fontSize: 14 }}>
                    {formatDate(selectedReport.createdAt)}
                  </p>
                </div>

                <div style={{ marginBottom: 11 }}>
                  <small className="muted" style={{ fontSize: 12 }}>
                    Report reason
                  </small>
                  <p style={{ margin: "3px 0 0", fontSize: 14, fontWeight: 600 }}>
                    {selectedReport.reason.replaceAll("_", " ")}
                  </p>
                </div>

                <div>
                  <small className="muted" style={{ fontSize: 12 }}>
                    Description
                  </small>
                  <p style={{
                    margin: "3px 0 0",
                    fontSize: 14,
                    lineHeight: 1.5,
                    whiteSpace: "pre-wrap",
                  }}>
                    {selectedReport.description || "No description provided."}
                  </p>
                </div>
              </div>

              <div style={{
                padding: 13,
                borderRadius: 10,
                background: "var(--admin-detail-card)",
                border: "1px solid var(--admin-soft-card-border)",
                color: "var(--ink)",
                marginBottom: 16,
              }}>
                <h4 style={{ marginTop: 0 }}>Reporter</h4>
                <p style={{ marginBottom: 4 }}>
                  {selectedReport.reporter?.name || "Unavailable"}
                </p>
                <small className="muted">
                  {selectedReport.reporter?.email || "—"}
                </small>
              </div>

              {selectedReport.target === "LISTING" && (
                <div style={{
                  padding: 13,
                  borderRadius: 10,
                  background: "var(--admin-detail-card)",
                  border: "1px solid var(--admin-soft-card-border)",
                  color: "var(--ink)",
                  marginBottom: 16,
                }}>
                  <h4 style={{ marginTop: 0 }}>Reported listing</h4>

                  {selectedReport.item ? (
                    <>
                      {(
                        selectedReport.item.imageUrls?.length
                          ? selectedReport.item.imageUrls
                          : selectedReport.item.imageUrl
                            ? [selectedReport.item.imageUrl]
                            : []
                      ).map((url, index) => (
                        <img
                          key={index}
                          src={url}
                          alt="Reported listing"
                          style={{
                            width: "100%",
                            maxHeight: 180,
                            objectFit: "cover",
                            borderRadius: 9,
                            marginBottom: 8,
                          }}
                        />
                      ))}

                      <strong>{selectedReport.item.title}</strong>
                      <p>{selectedReport.item.description}</p>
                      <small className="muted">
                        {selectedReport.item.category} ·{" "}
                        {selectedReport.item.mode} ·{" "}
                        {selectedReport.item.status}
                      </small>
                      <p>
                        Owner: {selectedReport.item.owner?.name || "Unavailable"}
                      </p>
                      <small className="muted">
                        {selectedReport.item.owner?.email || "—"}
                      </small>
                    </>
                  ) : (
                    <p className="muted">
                      The reported listing is no longer available.
                    </p>
                  )}
                </div>
              )}

              {selectedReport.target === "USER" && (
                <div style={{
                  padding: 13,
                  borderRadius: 10,
                  background: "var(--surface, #f5f5f5)",
                  marginBottom: 16,
                }}>
                  <h4 style={{ marginTop: 0 }}>Reported user</h4>

                  {selectedReport.reportedUser ? (
                    <>
                      <p>{selectedReport.reportedUser.name}</p>
                      <small className="muted">
                        {selectedReport.reportedUser.email}
                      </small>
                      <p>
                        Account status:{" "}
                        {selectedReport.reportedUser.isSuspended
                          ? "Suspended"
                          : "Active"}
                      </p>
                    </>
                  ) : (
                    <p className="muted">
                      The reported user is no longer available.
                    </p>
                  )}
                </div>
              )}

              <div style={{ marginBottom: 16 }}>
                <small className="muted">Current status</small>
                <p style={{
                  color: statusColor(selectedReport.status),
                  fontWeight: 700,
                }}>
                  {selectedReport.status}
                </p>

                <small className="muted">Last reviewed</small>
                <p>{formatDate(selectedReport.reviewedAt)}</p>
              </div>

              <h4>Update report</h4>

              <label style={{
                display: "block",
                marginBottom: 7,
                fontSize: 13,
                fontWeight: 600,
              }}>
                Report status
              </label>

              <select
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value)}
                style={{
                  ...inputStyle,
                  marginBottom: 14,
                }}
              >
                <option value="PENDING">Pending</option>
                <option value="REVIEWED">Under review</option>
                <option value="RESOLVED">Resolved</option>
                <option value="DISMISSED">Dismissed</option>
              </select>

              <label style={{
                display: "block",
                marginBottom: 7,
                fontSize: 13,
                fontWeight: 600,
              }}>
                Administrator note
              </label>

              <textarea
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                maxLength={500}
                rows={4}
                placeholder="Add investigation notes or explain your decision..."
                style={{
                  ...inputStyle,
                  resize: "vertical",
                  marginBottom: 6,
                }}
              />

              <small className="muted">
                {adminNote.length}/500 characters
              </small>

              <button
                onClick={updateReport}
                disabled={saving}
                style={{
                  ...buttonStyle,
                  width: "100%",
                  marginTop: 14,
                  background: "#315F46",
                  color: "#FFFFFF",
                  border: "1px solid #315F46",
                  borderRadius: "9px",
                  fontSize: "13px",
                  fontWeight: 600,
                  opacity: saving ? 0.6 : 1,
                }}
              >
                {saving ? "Saving..." : "Save report changes"}
              </button>

              {/* Administrator action history */}
              <div style={{ marginTop: 25 }}>
                <h4>Administrator action history</h4>

                {historyLoading ? (
                  <p className="muted">Loading action history...</p>
                ) : reportHistory.length === 0 ? (
                  <p className="muted">
                    No administrator actions recorded yet.
                  </p>
                ) : (
                  <div style={{
                    borderLeft: "2px solid var(--border, #ddd)",
                    marginLeft: 7,
                    paddingLeft: 18,
                  }}>
                    {reportHistory.map((action) => (
                      <div
                        key={action.id}
                        style={{
                          position: "relative",
                          paddingBottom: 20,
                        }}
                      >
                        <div style={{
                          position: "absolute",
                          left: -24,
                          top: 4,
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: "var(--accent, #285b45)",
                        }} />

                        <strong>
                          {action.previousStatus === action.newStatus
                            ? `Updated report: ${action.newStatus}`
                            : `${action.previousStatus} → ${action.newStatus}`}
                        </strong>

                        <p style={{ margin: "5px 0" }}>
                          {action.admin?.name || "Administrator"}
                        </p>

                        {action.adminNote && (
                          <p className="muted" style={{
                            whiteSpace: "pre-wrap",
                            margin: "5px 0",
                          }}>
                            {action.adminNote}
                          </p>
                        )}

                        <small className="muted">
                          {formatDate(action.createdAt)}
                        </small>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </>
          )}
        </div>
      </div>
    </section>
  );
}



function AdminListingManagement({ token, onNotify }) {
  const [items, setItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [moderationFilter, setModerationFilter] = useState("");

  const [counts, setCounts] = useState({
    total: 0,
    active: 0,
    removed: 0
  });

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [removalReason, setRemovalReason] = useState("");

  const cardStyle = {
    background: "var(--panel, #fff)",
    border: "1px solid var(--border, #e5e7eb)",
    borderRadius: 14,
    padding: 14
  };

  const buttonStyle = {
    padding: "9px 13px",
    borderRadius: 9,
    border: "1px solid var(--border, #ddd)",
    background: "var(--panel, #fff)",
    color: "inherit",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 600
  };

  const inputStyle = {
    width: "100%",
    padding: 9,
    borderRadius: 9,
    border: "1px solid var(--border, #ddd)",
    background: "var(--bg, #fff)",
    color: "inherit",
    boxSizing: "border-box"
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const loadItems = async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: "10"
      });

      if (search.trim()) params.set("q", search.trim());
      if (category.trim()) params.set("category", category.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (moderationFilter) params.set("moderation", moderationFilter);

      const data = await api(
        `/api/admin/items?${params.toString()}`,
        { token }
      );

      setItems(data.items || []);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadCounts = async () => {
    try {
      const [all, active, removed] = await Promise.all([
        api("/api/admin/items?limit=1", { token }),
        api("/api/admin/items?moderation=active&limit=1", { token }),
        api("/api/admin/items?moderation=removed&limit=1", { token })
      ]);

      setCounts({
        total: all.pagination.total,
        active: active.pagination.total,
        removed: removed.pagination.total
      });
    } catch (err) {
      console.error("Could not load listing counts:", err);
    }
  };

  useEffect(() => {
    loadItems();
  }, [
    pagination.page,
    search,
    category,
    statusFilter,
    moderationFilter
  ]);

  useEffect(() => {
    loadCounts();
  }, []);

  const openItem = async (itemId) => {
    try {
      setDetailLoading(true);
      setRemovalReason("");

      const data = await api(
        `/api/admin/items/${itemId}`,
        { token }
      );

      setSelectedItem(data.item);
    } catch (err) {
      onNotify(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const moderateItem = async (action) => {
    if (!selectedItem) return;

    if (action === "REMOVED" && !removalReason.trim()) {
      onNotify("Please provide a reason for removing this listing.");
      return;
    }

    const confirmation = action === "REMOVED"
      ? `Are you sure you want to remove "${selectedItem.title}"?`
      : `Are you sure you want to restore "${selectedItem.title}"?`;

    if (!window.confirm(confirmation)) return;

    try {
      setSaving(true);

      const data = await api(
        `/api/admin/items/${selectedItem.id}/removal`,
        {
          method: "PATCH",
          token,
          body: JSON.stringify({
            action,
            reason: removalReason.trim()
          })
        }
      );

      onNotify(data.message);
      setRemovalReason("");

      await openItem(selectedItem.id);
      await loadItems();
      await loadCounts();
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSaving(false);
    }
  };

  const statusColor = (status) => {
    const colors = {
      AVAILABLE: "#16a34a",
      RESERVED: "#d97706",
      COMPLETED: "#6b7280"
    };

    return colors[status] || "inherit";
  };

  return (
    <section className="page-section">
      {/* Page heading */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 10,
        marginBottom: 12
      }}>
        <div>
          <p className="eyebrow muted">ADMINISTRATION</p>
          <h2>Listing Management</h2>
          <p className="muted">
            Review, investigate and moderate campus listings.
          </p>
        </div>

        <button
          style={buttonStyle}
          onClick={() => {
            loadItems();
            loadCounts();
            if (selectedItem) openItem(selectedItem.id);
          }}
          disabled={loading}
        >
          <RefreshCw size={14} style={{ marginRight: 6 }} />
          Refresh
        </button>
      </div>

      {/* Listing statistics */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: 10,
        marginBottom: 12
      }}>
        {[
          ["Total listings", counts.total, "inherit"],
          ["Active listings", counts.active, "#16a34a"],
          ["Removed listings", counts.removed, "#dc2626"]
        ].map(([label, count, color]) => (
          <div key={label} style={{
            ...cardStyle,
            padding: "14px 16px",
            background: "#FFFFFF",
            color: "var(--ink)",
            minHeight: 0
          }}>
            <p className="muted" style={{ fontSize: 12, margin: "0 0 7px" }}>
              {label}
            </p>
            <strong style={{
              display: "block",
              margin: 0,
              fontSize: 26,
              lineHeight: 1.2,
              fontWeight: 650,
              color
            }}>
              {count}
            </strong>
          </div>
        ))}
      </div>

      {/* Search and filters */}
      <div style={{
        ...cardStyle,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 9,
        marginBottom: 14,
        padding: 10
      }}>
        <div style={{ flex: "2 1 200px", minWidth: 0 }}>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            placeholder="Search title, description or seller..."
            style={inputStyle}
          />
        </div>

        <div style={{ flex: "1 1 130px", minWidth: 0 }}>
          <input
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            placeholder="Category..."
            style={inputStyle}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPagination(prev => ({ ...prev, page: 1 }));
          }}
          style={{ ...buttonStyle, minWidth: 155, whiteSpace: "nowrap", padding: "9px 12px", fontSize: 13 }}
        >
          <option value="">All listing statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="RESERVED">Reserved</option>
          <option value="COMPLETED">Completed</option>
        </select>

        <select
          value={moderationFilter}
          onChange={(e) => {
            setModerationFilter(e.target.value);
            setPagination(prev => ({ ...prev, page: 1 }));
          }}
          style={{ ...buttonStyle, minWidth: 165, whiteSpace: "nowrap", padding: "9px 12px", fontSize: 13 }}
        >
          <option value="">All moderation states</option>
          <option value="active">Active</option>
          <option value="removed">Removed</option>
        </select>
      </div>

      {error && (
        <div style={{
          ...cardStyle,
          marginBottom: 12,
          color: "#dc2626"
        }}>
          {error}
          <button
            style={{ ...buttonStyle, marginLeft: 12 }}
            onClick={loadItems}
          >
            Retry
          </button>
        </div>
      )}

      {/* Listing table and details */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: 14,
        alignItems: "start"
      }}>
        {/* Listing list */}
        <div style={{ ...cardStyle, fontSize: 14 }}>
          <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: 17 }}>
            All listings
          </h3>

          {loading ? (
            <p className="muted">Loading listings...</p>
          ) : items.length === 0 ? (
            <p className="muted">No listings found.</p>
          ) : (
            items.map(item => (
              <div
                key={item.id}
                style={{
                  padding: selectedItem?.id === item.id ? "10px 11px" : "11px 0",
                  margin: selectedItem?.id === item.id ? "3px 0 7px" : 0,
                  borderBottom: selectedItem?.id === item.id
                    ? "none"
                    : "1px solid var(--border, #eee)",
                  borderLeft: selectedItem?.id === item.id
                    ? "3px solid #315d4b"
                    : "3px solid transparent",
                  borderRadius: selectedItem?.id === item.id ? 9 : 0,
                  background: selectedItem?.id === item.id
                    ? "#eef3ee"
                    : "transparent",
                  transition: "background 0.18s ease, border-color 0.18s ease"
                }}
              >
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 8
                }}>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 15, fontWeight: 650 }}>{item.title}</strong>

                    <p className="muted" style={{
                      margin: "3px 0",
                      fontSize: 13,
                      lineHeight: 1.4
                    }}>
                      {item.owner?.name || "Unknown seller"}
                    </p>

                    <small className="muted" style={{ fontSize: 13 }}>
                      {item.category} · {item.mode} · ₹{item.price}
                    </small>
                  </div>

                  <span style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: item.isRemoved ? "#dc2626" : "#16a34a",
                    whiteSpace: "nowrap"
                  }}>
                    {item.isRemoved ? "REMOVED" : "ACTIVE"}
                  </span>
                </div>

                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: 8,
                  gap: 8
                }}>
                  <small style={{
                    color: statusColor(item.status),
                    fontWeight: 600
                  }}>
                    {item.status}
                  </small>

                  <button
                    style={{ ...buttonStyle, padding: "8px 12px", fontSize: 13 }}
                    onClick={() => openItem(item.id)}
                  >
                    View details
                  </button>
                </div>
              </div>
            ))
          )}

          {/* Pagination */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            marginTop: 12
          }}>
            <button
              style={buttonStyle}
              disabled={pagination.page <= 1 || loading}
              onClick={() => setPagination(prev => ({
                ...prev,
                page: prev.page - 1
              }))}
            >
              Previous
            </button>

            <small className="muted">
              Page {pagination.page} of {pagination.totalPages || 1}
            </small>

            <button
              style={buttonStyle}
              disabled={
                pagination.page >= pagination.totalPages || loading
              }
              onClick={() => setPagination(prev => ({
                ...prev,
                page: prev.page + 1
              }))}
            >
              Next
            </button>
          </div>

          <small className="muted">
            {pagination.total} total listings
          </small>
        </div>

        {/* Listing details */}
        <div style={{ ...cardStyle, fontSize: 14 }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: 12
          }}>
            <h3 style={{ margin: 0, fontSize: 17 }}>
              Listing details
            </h3>

            {selectedItem && (
              <button
                type="button"
                aria-label="Close listing details"
                title="Close details"
                onClick={() => {
                  setSelectedItem(null);
                  setRemovalReason("");
                }}
                style={{
                  width: 30,
                  height: 30,
                  padding: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 8,
                  border: "1px solid #d8e4d9",
                  background: "#eef4ee",
                  color: "#315d4b",
                  cursor: "pointer",
                  fontSize: 18,
                  lineHeight: 1
                }}
              >
                ×
              </button>
            )}
          </div>

          {detailLoading ? (
            <p className="muted">Loading listing details...</p>
          ) : !selectedItem ? (
            <div style={{
              textAlign: "center",
              padding: "24px 10px"
            }}>
              <Package size={32} style={{ opacity: 0.4 }} />
              <p className="muted">
                Select a listing to inspect and manage it.
              </p>
            </div>
          ) : (
            <>
              {/* Basic listing information */}
              <div style={{ marginBottom: 12 }}>
                <small className="muted">Listing ID</small>
                <p style={{
                  margin: "4px 0 12px",
                  fontSize: 15,
                  overflowWrap: "anywhere"
                }}>
                  {selectedItem.id}
                </p>

                <small className="muted">Created</small>
                <p style={{ margin: "4px 0 12px", fontSize: 15 }}>
                  {formatDate(selectedItem.createdAt)}
                </p>

                <small className="muted">Title</small>
                <h3 style={{ margin: "4px 0 8px", fontSize: 19 }}>
                  {selectedItem.title}
                </h3>

                <p style={{
                  whiteSpace: "pre-wrap",
                  margin: "0 0 8px",
                  fontSize: 15
                }}>
                  {selectedItem.description}
                </p>

                <small className="muted">
                  {selectedItem.category} · {selectedItem.mode} ·{" "}
                  {selectedItem.condition}
                </small>

                <p style={{ margin: "8px 0", fontSize: 15 }}>
                  Price: ₹{selectedItem.price}
                </p>

                <p style={{ margin: "7px 0" }}>
                  Status:{" "}
                  <strong style={{
                    color: statusColor(selectedItem.status)
                  }}>
                    {selectedItem.status}
                  </strong>
                </p>

                <p style={{ margin: "8px 0 0", fontSize: 15 }}>
                  Location: {selectedItem.location || "Not provided"}
                </p>
              </div>

              {/* Listing images */}
              <div style={{
                padding: 14,
                borderRadius: 10,
                background: "var(--surface, #f5f5f5)",
                marginBottom: 12
              }}>
                <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>
                  Listing images
                </h4>

                {(
                  selectedItem.imageUrls?.length
                    ? selectedItem.imageUrls
                    : selectedItem.imageUrl
                      ? [selectedItem.imageUrl]
                      : []
                ).length > 0 ? (
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))",
                    gap: 8
                  }}>
                    {(
                      selectedItem.imageUrls?.length
                        ? selectedItem.imageUrls
                        : [selectedItem.imageUrl]
                    ).map((url, index) => (
                      <img
                        key={index}
                        src={url}
                        alt={selectedItem.title}
                        style={{
                          width: "100%",
                          height: 120,
                          objectFit: "cover",
                          borderRadius: 9
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ margin: "4px 0" }}>
                    No images uploaded.
                  </p>
                )}
              </div>

              {/* Seller information */}
              <div style={{
                padding: 11,
                borderRadius: 10,
                background: "var(--surface, #f5f5f5)",
                marginBottom: 12
              }}>
                <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>
                  Seller information
                </h4>

                <p style={{ margin: "3px 0" }}>
                  {selectedItem.owner?.name || "Unavailable"}
                </p>

                <small className="muted">
                  {selectedItem.owner?.email || "—"}
                </small>

                <p style={{ margin: "6px 0 3px" }}>
                  Phone: {selectedItem.owner?.phone || "Not provided"}
                </p>

                <small className="muted">
                  {selectedItem.owner?.department || ""}
                  {selectedItem.owner?.studyYear
                    ? ` · Year ${selectedItem.owner.studyYear}`
                    : ""}
                </small>
              </div>

              {/* Activity statistics */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 8,
                marginBottom: 12
              }}>
                {[
                  ["Requests", selectedItem._count?.requests ?? 0],
                  ["Favorites", selectedItem._count?.favorites ?? 0],
                  ["Reports", selectedItem._count?.reports ?? 0]
                ].map(([label, count]) => (
                  <div key={label} style={{
                    padding: 9,
                    borderRadius: 9,
                    background: "var(--surface, #f5f5f5)"
                  }}>
                    <strong>{count}</strong>
                    <small className="muted" style={{
                      display: "block",
                      marginTop: 3
                    }}>
                      {label}
                    </small>
                  </div>
                ))}
              </div>

              {/* Moderation status */}
              <div style={{ marginBottom: 12 }}>
                <h4 style={{ margin: "0 0 7px" }}>
                  Moderation status
                </h4>

                <p style={{
                  fontWeight: 700,
                  margin: "5px 0",
                  color: selectedItem.isRemoved ? "#dc2626" : "#16a34a"
                }}>
                  {selectedItem.isRemoved
                    ? "Removed from marketplace"
                    : "Active on marketplace"}
                </p>

                {selectedItem.isRemoved && (
                  <>
                    <small className="muted">Removal reason</small>
                    <p style={{ margin: "3px 0 7px" }}>
                      {selectedItem.removalReason || "No reason recorded."}
                    </p>

                    <small className="muted">Removed on</small>
                    <p style={{ margin: "3px 0" }}>
                      {formatDate(selectedItem.removedAt)}
                    </p>
                  </>
                )}
              </div>

              {/* Remove or restore */}
              <div style={{
                padding: 11,
                borderRadius: 10,
                background: "var(--surface, #f5f5f5)",
                marginBottom: 14
              }}>
                <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>
                  {selectedItem.isRemoved
                    ? "Restore listing"
                    : "Remove listing"}
                </h4>

                {!selectedItem.isRemoved ? (
                  <>
                    <label style={{
                      display: "block",
                      marginBottom: 6,
                      fontSize: 13,
                      fontWeight: 600
                    }}>
                      Reason for removal
                    </label>

                    <textarea
                      value={removalReason}
                      onChange={(e) => setRemovalReason(e.target.value)}
                      maxLength={500}
                      rows={3}
                      placeholder="Explain why this listing should be removed..."
                      style={{
                        ...inputStyle,
                        resize: "vertical"
                      }}
                    />

                    <small className="muted">
                      {removalReason.length}/500 characters
                    </small>

                    <button
                      onClick={() => moderateItem("REMOVED")}
                      disabled={saving || !removalReason.trim()}
                      style={{
                        ...buttonStyle,
                        width: "100%",
                        marginTop: 9,
                        background: "#dc2626",
                        color: "#fff",
                        border: "none",
                        opacity: saving ? 0.6 : 1
                      }}
                    >
                      {saving ? "Processing..." : "Remove listing"}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="muted" style={{ margin: "4px 0 8px" }}>
                      This listing is currently hidden from the marketplace.
                      You can restore it to make it visible again.
                    </p>

                    <button
                      onClick={() => moderateItem("RESTORED")}
                      disabled={saving}
                      style={{
                        ...buttonStyle,
                        width: "100%",
                        marginTop: 6,
                        background: "var(--accent, #285b45)",
                        color: "#fff",
                        border: "none",
                        opacity: saving ? 0.6 : 1
                      }}
                    >
                      {saving ? "Processing..." : "Restore listing"}
                    </button>
                  </>
                )}
              </div>

              {/* Moderation history */}
              <div>
                <h4 style={{ margin: "0 0 8px" }}>
                  Moderation history
                </h4>

                {!selectedItem.moderationActions?.length ? (
                  <p className="muted" style={{ margin: "4px 0" }}>
                    No moderation actions recorded yet.
                  </p>
                ) : (
                  <div style={{
                    borderLeft: "2px solid var(--border, #ddd)",
                    marginLeft: 7,
                    paddingLeft: 18
                  }}>
                    {selectedItem.moderationActions.map(action => (
                      <div
                        key={action.id}
                        style={{
                          position: "relative",
                          paddingBottom: 14
                        }}
                      >
                        <div style={{
                          position: "absolute",
                          left: -24,
                          top: 4,
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: action.action === "REMOVED"
                            ? "#dc2626"
                            : "#16a34a"
                        }} />

                        <strong style={{
                          color: action.action === "REMOVED"
                            ? "#dc2626"
                            : "#16a34a"
                        }}>
                          {action.action === "REMOVED"
                            ? "Listing removed"
                            : "Listing restored"}
                        </strong>

                        <p style={{ margin: "4px 0" }}>
                          {action.admin?.name || "Administrator"}
                        </p>

                        {action.reason && (
                          <p className="muted" style={{
                            whiteSpace: "pre-wrap",
                            margin: "4px 0"
                          }}>
                            {action.reason}
                          </p>
                        )}

                        <small className="muted">
                          {formatDate(action.createdAt)}
                        </small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}









function AdminDashboard({ data, loading, error, onRefresh }) {
  const stats = data?.statistics || {};
  const categories = data?.categoryDistribution || [];
  const transactionActivity = data?.transactionActivity || [];

  const maxTransactionCount = Math.max(
    ...transactionActivity.map((day) => day.count),
    1
  );

  const totalTransactionsLast30Days = transactionActivity.reduce(
    (total, day) => total + day.count,
    0
  );

  const maxCategoryCount = Math.max(
    ...categories.map((category) => category._count?._all ?? category.count ?? 0),
    1
  );

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short"
        })
      : "—";

  const reportTarget = (report) =>
    report.target === "LISTING"
      ? report.item?.title || "Deleted listing"
      : report.reportedUser?.name || "Deleted user";

  return (
    <section className="page-section admin-dashboard">
      <div className="eyebrow muted">REUSE CAMPUS ADMINISTRATION</div>

      <div className="admin-heading">
        <div>
          <h1>Platform <i>overview.</i></h1>
          <p className="page-subtitle">
            Monitor marketplace activity, users, transactions and reports.
          </p>
        </div>

        <button
          type="button"
          className="admin-refresh"
          onClick={onRefresh}
          disabled={loading}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "9px",
            padding: "11px 18px",
            border: "1px solid #d8dfd8",
            borderRadius: "10px",
            background: "#ffffff",
            color: "#294b3b",
            fontSize: "14px",
            fontWeight: 600,
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.65 : 1,
            transition: "all 0.2s ease"
          }}
        >
          <RefreshCw size={16} />
          {loading ? "Refreshing..." : "Refresh data"}
</button>
      </div>

      {error && (
        <div className="admin-error">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="admin-loading">
          Loading platform statistics...
        </div>
      ) : data ? (
        <>
          <div className="dashboard-stats admin-stats">
            <div>
              <span>Total users</span>
              <strong>{stats.totalUsers ?? 0}</strong>
              <small>{stats.studentUsers ?? 0} student accounts</small>
            </div>

            <div>
              <span>Total listings</span>
              <strong>{stats.totalListings ?? 0}</strong>
              <small>{stats.availableListings ?? 0} currently available</small>
            </div>

            <div>
              <span>Total requests</span>
              <strong>{stats.totalRequests ?? 0}</strong>
              <small>{stats.activeRequests ?? 0} active requests</small>
            </div>

            <div>
              <span>Pending reports</span>
              <strong>{stats.pendingReports ?? 0}</strong>
              <small>{stats.totalReports ?? 0} reports submitted</small>
            </div>
          </div>

          <div className="dashboard-stats admin-secondary-stats">
            <div>
              <span>Completed transactions</span>
              <strong>{stats.completedTransactions ?? 0}</strong>
              <small>Across the platform</small>
            </div>

            <div>
              <span>Resolved reports</span>
              <strong>{stats.resolvedReports ?? 0}</strong>
              <small>Resolved or dismissed</small>
            </div>
          </div>

          <div className="admin-analytics-grid">
            <div className="dash-panel admin-panel analytics-panel">
              <div className="panel-title">
                User Analytics
                <span>USERS</span>
              </div>

              <div
                className="analytics-stat-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "14px"
                }}
              >
                {[
                  ["Total students", stats.studentUsers ?? 0],
                  ["Active users", stats.activeUsers ?? 0],
                  ["Suspended users", stats.suspendedUsers ?? 0],
                  ["New users · 30 days", stats.newUsersLast30Days ?? 0]
                ].map(([label, value]) => (
                  <div
                    className="analytics-stat"
                    key={label}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "16px",
                      padding: "14px 16px",
                      minWidth: 0,
                      border: "1px solid #e8ebe6",
                      borderRadius: "10px",
                      background: "#fafbf9"
                    }}
                  >
                    <span
                      style={{
                        fontSize: "14px",
                        lineHeight: 1.5,
                        color: "#737b74"
                      }}
                    >
                      {label}
                    </span>

                    <strong
                      style={{
                        fontSize: "21px",
                        lineHeight: 1,
                        color: "#315b48",
                        flexShrink: 0
                      }}
                    >
                      {value}
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="dash-panel admin-panel analytics-panel">
              <div className="panel-title">
                Listing Analytics
                <span>MARKETPLACE</span>
              </div>

              <div
                className="analytics-stat-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "14px"
                }}
              >
                {[
                  ["Available", stats.availableListings ?? 0],
                  ["Reserved", stats.reservedListings ?? 0],
                  ["Completed", stats.completedListings ?? 0],
                  ["Removed", stats.removedListings ?? 0]
                ].map(([label, value]) => (
                  <div
                    className="analytics-stat"
                    key={label}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "16px",
                      padding: "14px 16px",
                      minWidth: 0,
                      border: "1px solid #e8ebe6",
                      borderRadius: "10px",
                      background: "#fafbf9"
                    }}
                  >
                    <span
                      style={{
                        fontSize: "14px",
                        lineHeight: 1.5,
                        color: "#737b74"
                      }}
                    >
                      {label}
                    </span>

                    <strong
                      style={{
                        fontSize: "21px",
                        lineHeight: 1,
                        color: "#315b48",
                        flexShrink: 0
                      }}
                    >
                      {value}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>


          <div className="admin-analytics-grid">
            <div className="dash-panel admin-panel analytics-panel">
              <div className="panel-title">
                Listing Categories
                <span>MARKETPLACE</span>
              </div>

              {categories.length > 0 ? (
                <div className="category-analytics">
                  {categories.map((item) => {
                    const percentage = stats.totalListings
                      ? Math.round((item.count / stats.totalListings) * 100)
                      : 0;

                    return (
                      <div className="category-row" key={item.category}>
                        <div className="category-info">
                          <strong>{item.category}</strong>
                          <span>
                            {item.count} listings · {percentage}%
                          </span>
                        </div>

                        <div className="category-track">
                          <div
                            className="category-fill"
                            style={{
                              width: `${(item.count / maxCategoryCount) * 100}%`
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="admin-empty">
                  No listing categories available yet.
                </p>
              )}
            </div>
          </div>

          <div className="dash-panel admin-panel transaction-analytics-panel">
            <div className="panel-title">
              Transaction Activity
              <span>LAST 30 DAYS</span>
            </div>

            <div className="transaction-chart-summary">
              <div>
                <strong>{totalTransactionsLast30Days}</strong>
                <span>Requests created in the last 30 days</span>
              </div>
            </div>

            {transactionActivity.length > 0 ? (
              <div className="transaction-chart">
                {transactionActivity.map((day, index) => {
                  const height = day.count
                    ? Math.max((day.count / maxTransactionCount) * 100, 5)
                    : 0;

                  const showLabel = index % 5 === 0 || index === 29;

                  return (
                    <div
                      className="transaction-chart-column"
                      key={day.date}
                      title={`${day.date}: ${day.count} requests`}
                    >
                      <div className="transaction-chart-bar-wrapper">
                        <div
                          className="transaction-chart-bar"
                          style={{ height: `${height}%` }}
                        />
                      </div>

                      <span className="transaction-chart-label">
                        {showLabel
                          ? new Date(`${day.date}T00:00:00`).toLocaleDateString(
                              "en-IN",
                              { day: "numeric", month: "short" }
                            )
                          : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="admin-empty">
                No transaction activity available yet.
              </p>
            )}
          </div>

          


          <div className="admin-content-grid">
            <div className="dash-panel admin-panel">
              <div className="panel-title">
                Recent reports
                <span>MODERATION</span>
              </div>

              {data.recentReports?.length > 0 ? (
                <div className="admin-record-list">
                  {data.recentReports.map((report) => (
                    <div className="admin-record" key={report.id}>
                      <div className="admin-record-main">
                        <strong>{report.reason.replaceAll("_", " ")}</strong>
                        <span>
                          {report.target} · {reportTarget(report)}
                        </span>
                        <small>
                          Reported by {report.reporter?.name || "Unknown"} ·{" "}
                          {formatDate(report.createdAt)}
                        </small>
                      </div>

                      <span className={`admin-status status-${report.status.toLowerCase()}`}>
                        {report.status.replaceAll("_", " ")}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">No reports submitted yet.</p>
              )}
            </div>

            <div className="dash-panel admin-panel">
              <div className="panel-title">
                Recent transactions
                <span>ACTIVITY</span>
              </div>

              {data.recentRequests?.length > 0 ? (
                <div className="admin-record-list">
                  {data.recentRequests.map((request) => (
                    <div className="admin-record" key={request.id}>
                      <div className="admin-record-main">
                        <strong>
                          {request.item?.title || "Deleted listing"}
                        </strong>
                        <span>
                          {request.requester?.name || "Unknown buyer"} →{" "}
                          {request.owner?.name || "Unknown seller"}
                        </span>
                        <small>
                          {request.type} · {formatDate(request.createdAt)}
                        </small>
                        <small>
                          Pickup: {request.pickupStatus.replaceAll("_", " ")}
                        </small>
                      </div>

                      <span className={`admin-status status-${request.status.toLowerCase()}`}>
                        {request.status.replaceAll("_", " ")}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">No transactions yet.</p>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="admin-empty">
          No dashboard data available.
          <button onClick={onRefresh}>Try again</button>
        </div>
      )}
    </section>
  );
}

function CreateModal({onClose,onSubmit,busy}) {
  const [form,setForm]=useState({
  title:"",
  category:"Books",
  mode:"Sell",
  price:"",
  condition:"Good",
  description:"",
  location:"",
  images: []
});



  const [imagePreviews, setImagePreviews] = useState([]);
  const [imageError, setImageError] = useState("");
  const update=(k,v)=>setForm(x=>({...x,[k]:v}));
  return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className="modal"><div className="modal-head"><div><div className="eyebrow muted">GIVE IT A SECOND LIFE</div><h2>List an <i>item.</i></h2></div><button className="icon-button" onClick={onClose}><X/></button></div><form onSubmit={e=>{e.preventDefault();onSubmit(form);}} className="form-grid">
    <label className="field full">Item name<input required minLength="3" maxLength="90" value={form.title} onChange={e=>update("title",e.target.value)} placeholder="e.g. Engineering Mathematics textbook"/></label>
    <label className="field">Category<select value={form.category} onChange={e=>update("category",e.target.value)}>{categories.slice(1).map(c=><option key={c}>{c}</option>)}</select></label>
    <label className="field">Reuse method<select value={form.mode} onChange={e=>update("mode",e.target.value)}>{modes.slice(1).map(m=><option key={m}>{m}</option>)}</select></label>
    {form.mode==="Sell"&&<label className="field">Price (₹)<input type="number" min="0" max="1000000" value={form.price} onChange={e=>update("price",e.target.value)} placeholder="e.g. 250" onWheel={e => e.currentTarget.blur()}/></label>}
    <label className="field">Condition<select value={form.condition} onChange={e=>update("condition",e.target.value)}><option>Like new</option><option>Good</option><option>Used</option><option>Needs repair</option></select></label>
    <label className="field full">
      Listing location
      <input
        required
        maxLength="100"
        value={form.location}
        onChange={e=>update("location",e.target.value)}
        placeholder="e.g. Hostel Block A"
      />
    </label>
    <label className="field full">Description<textarea required minLength="5" maxLength="600" rows="3" value={form.description} onChange={e=>update("description",e.target.value)} placeholder="Add a few details about the item..."/></label>

    <div className="field full">
      <label>Product photos (optional)</label>

      <div className="photo-upload-grid">
        {imagePreviews.map((preview, index) => (
          <div className="photo-preview" key={index}>
            <img src={preview} alt={`Product ${index + 1}`} />

            {index === 0 && (
              <span className="cover-label">Cover</span>
            )}

            <button
              type="button"
              className="remove-photo"
              onClick={() => {
                URL.revokeObjectURL(imagePreviews[index]);

                setImagePreviews(prev =>
                  prev.filter((_, i) => i !== index)
                );

                setForm(prev => ({
                  ...prev,
                  images: prev.images.filter((_, i) => i !== index)
                }));
              }}
            >
              <X size={14} />
            </button>
          </div>
        ))}

        {form.images.length < 5 && (
          <label className="add-photo-button">
            <Plus size={24} />
            <span>Add photo</span>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              hidden
              onChange={(e) => {
                const selected = Array.from(e.target.files || []);
                const validTypes = [
                  "image/jpeg",
                  "image/png",
                  "image/webp",
                  "image/gif"
                ];

                if (form.images.length + selected.length > 5) {
                  setImageError("You can upload a maximum of 5 photos.");
                  e.target.value = "";
                  return;
                }

                if (selected.some(file => !validTypes.includes(file.type))) {
                  setImageError("Only JPG, PNG, WEBP or GIF images are allowed.");
                  e.target.value = "";
                  return;
                }

                if (selected.some(file => file.size > 4 * 1024 * 1024)) {
                  setImageError("Each photo must be smaller than 4 MB.");
                  e.target.value = "";
                  return;
                }

                const totalSize = [...form.images, ...selected]
                  .reduce((total, file) => total + file.size, 0);

                if (totalSize > 20 * 1024 * 1024) {
                  setImageError("The total size of all photos must not exceed 20 MB.");
                  e.target.value = "";
                  return;
                }

                setImageError("");
                setForm(prev => ({
                  ...prev,
                  images: [...prev.images, ...selected]
                }));

                setImagePreviews(prev => [
                  ...prev,
                  ...selected.map(file => URL.createObjectURL(file))
                ]);

                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>

  <small className="upload-hint">
    Upload up to 5 photos · JPG, PNG, WEBP or GIF · 4 MB per photo
  </small>

  {imageError && (
    <small className="field-error">{imageError}</small>
  )}
</div>



    <div className="info-banner">
      <Sparkles size={20} />
      <div>
        <strong>Give your item a second life!</strong>
        <p>
          Add clear photos and an honest description to help fellow students find what they need.
        </p>
      </div>
    </div>


    <div className="modal-actions full"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit" disabled={busy}><Plus size={16}/>{busy?" Publishing…":" Publish listing"}</button></div>
  </form></div></div>;
}




function SaveSearchModal({
  onClose,
  onSubmit,
  busy,
  initialSearch,
  initialFilters
}) {
  const [name, setName] = useState(initialSearch?.name || "");

  const [query, setQuery] = useState(
    initialSearch?.query ?? initialFilters?.query ?? ""
  );

  const [category, setCategory] = useState(
    initialSearch?.category ?? initialFilters?.category ?? "All items"
  );

  const [mode, setMode] = useState(
    initialSearch?.mode ?? initialFilters?.mode ?? "All ways to reuse"
  );

  const handleSubmit = (e) => {
    e.preventDefault();

    onSubmit({
      name,
      query,
      category,
      mode,
      sort: initialSearch?.sort || initialFilters?.sort || "recent"
    });
  };

  const isEditing = Boolean(initialSearch);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal save-search-modal"
        onClick={e => e.stopPropagation()}
      >
        <div className="save-search-heading">
          <div className="save-search-icon">
            <Bookmark size={21} />
          </div>

          <h2>{isEditing ? "Edit saved search" : "Save this search"}</h2>

          <p>
            {isEditing
              ? "Update your search preferences whenever you need."
              : "Save your current filters and get notified about matching listings."}
          </p>
        </div>

        <form className="save-search-form" onSubmit={handleSubmit}>
          <div className="save-search-field">
            <label>Name your search</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Java textbooks"
              maxLength={60}
              required
              autoFocus
            />
            <small>A personal name to recognize this search later.</small>
          </div>

          <div className="save-search-field">
            <label>What are you looking for?</label>
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Enter a keyword, or leave blank"
            />
          </div>

          <div className="save-search-field">
            <label>Item category</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
            >
              {[
                "All items",
                "Books",
                "Electronics",
                "Stationery",
                "Hostel essentials"
              ].map(option => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="save-search-field">
            <label>How would you like to reuse it?</label>
            <select
              value={mode}
              onChange={e => setMode(e.target.value)}
            >
              {[
                "All ways to reuse",
                "Sell",
                "Exchange",
                "Donate",
                "Borrow"
              ].map(option => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="save-search-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={busy || !name.trim()}
            >
              <Bookmark size={16} />
              {busy
                ? "Saving..."
                : isEditing
                  ? "Update search"
                  : "Save search"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}





function EditModal({ item, onClose, onSubmit, busy }) {
  const [form, setForm] = useState({
    title: item.title,
    category: item.category,
    mode: item.mode,
    price: String(item.price || 0),
    condition: item.condition,
    description: item.description || "",
    location: item.location || "SRM AP Campus"
  });

  const [existingImageUrls, setExistingImageUrls] = useState(
    item.imageUrls?.length
      ? item.imageUrls
      : item.imageUrl
        ? [item.imageUrl]
        : []
  );

  const [newImages, setNewImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [imageError, setImageError] = useState("");

  const update = (k, v) =>
    setForm(x => ({ ...x, [k]: v }));

  const removeExistingImage = (index) => {
    setExistingImageUrls(prev =>
      prev.filter((_, i) => i !== index)
    );
  };

  const removeNewImage = (index) => {
    URL.revokeObjectURL(imagePreviews[index]);

    setNewImages(prev =>
      prev.filter((_, i) => i !== index)
    );

    setImagePreviews(prev =>
      prev.filter((_, i) => i !== index)
    );
  };

  const handleImageSelection = (e) => {
    const selected = Array.from(e.target.files || []);
    const validTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif"
    ];

    if (existingImageUrls.length + newImages.length + selected.length > 5) {
      setImageError("You can upload a maximum of 5 photos.");
      e.target.value = "";
      return;
    }

    if (selected.some(file => !validTypes.includes(file.type))) {
      setImageError("Only JPG, PNG, WEBP or GIF images are allowed.");
      e.target.value = "";
      return;
    }

    if (selected.some(file => file.size > 4 * 1024 * 1024)) {
      setImageError("Each photo must be smaller than 4 MB.");
      e.target.value = "";
      return;
    }

    const totalSize = [...newImages, ...selected].reduce(
      (total, file) => total + file.size,
      0
    );

    if (totalSize > 20 * 1024 * 1024) {
      setImageError("The total size of new photos must not exceed 20 MB.");
      e.target.value = "";
      return;
    }

    setImageError("");

    setNewImages(prev => [...prev, ...selected]);

    setImagePreviews(prev => [
      ...prev,
      ...selected.map(file => URL.createObjectURL(file))
    ]);

    e.target.value = "";
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    onSubmit({
      ...form,
      existingImageUrls,
      newImages
    });
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={e =>
        e.target === e.currentTarget && onClose()
      }
    >
      <div className="modal">
        <div className="modal-head">
          <div>
            <div className="eyebrow muted">
              KEEP YOUR LISTING CURRENT
            </div>
            <h2>Edit <i>item.</i></h2>
          </div>

          <button
            className="icon-button"
            type="button"
            onClick={onClose}
          >
            <X />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-grid">
          <label className="field full">
            Item name
            <input
              required
              minLength="3"
              maxLength="90"
              value={form.title}
              onChange={e => update("title", e.target.value)}
            />
          </label>

          <label className="field">
            Category
            <select
              value={form.category}
              onChange={e => update("category", e.target.value)}
            >
              {categories.slice(1).map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>

          <label className="field">
            Reuse method
            <select
              value={form.mode}
              onChange={e => update("mode", e.target.value)}
            >
              {modes.slice(1).map(m => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>

          {form.mode === "Sell" && (
            <label className="field">
              Price (₹)
              <input
                type="number"
                min="0"
                max="1000000"
                value={form.price}
                onChange={e => update("price", e.target.value)}
                onWheel={e => e.currentTarget.blur()}
              />
            </label>
          )}

          <label className="field">
            Condition
            <select
              value={form.condition}
              onChange={e => update("condition", e.target.value)}
            >
              <option>Like new</option>
              <option>Good</option>
              <option>Used</option>
              <option>Needs repair</option>
            </select>
          </label>

          <label className="field full">
            Description
            <textarea
              required
              minLength="5"
              maxLength="600"
              rows="3"
              value={form.description}
              onChange={e => update("description", e.target.value)}
            />
          </label>

          <div className="field full">
            <label>Product photos</label>

            <div className="photo-upload-grid">
              {existingImageUrls.map((url, index) => (
                <div className="photo-preview" key={url}>
                  <img
                    src={`${API}${url}`}
                    alt={`Existing product ${index + 1}`}
                  />

                  {index === 0 && newImages.length === 0 && (
                    <span className="cover-label">Cover</span>
                  )}

                  <button
                    type="button"
                    className="remove-photo"
                    onClick={() => removeExistingImage(index)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}

              {newImages.map((file, index) => (
                <div className="photo-preview" key={imagePreviews[index]}>
                  <img
                    src={imagePreviews[index]}
                    alt={`New product ${index + 1}`}
                  />

                  {existingImageUrls.length === 0 && index === 0 && (
                    <span className="cover-label">Cover</span>
                  )}

                  <button
                    type="button"
                    className="remove-photo"
                    onClick={() => removeNewImage(index)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}

              {existingImageUrls.length + newImages.length < 5 && (
                <label className="add-photo-button">
                  <Plus size={24} />
                  <span>Add photo</span>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    hidden
                    onChange={handleImageSelection}
                  />
                </label>
              )}
            </div>

            <small className="upload-hint">
              Up to 5 photos · 4 MB per photo · JPG, PNG, WEBP or GIF
            </small>

            {imageError && (
              <small className="field-error">{imageError}</small>
            )}
          </div>

          <div className="modal-actions full">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              className="primary-button"
              type="submit"
              disabled={busy}
            >
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


function ReportModal({ target, onClose, onSubmit, busy }) {
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");

  const reasons = [
    ["SPAM", "Spam or misleading promotion"],
    ["SCAM", "Scam or fraudulent activity"],
    ["INAPPROPRIATE_CONTENT", "Inappropriate content"],
    ["PROHIBITED_ITEM", "Prohibited item"],
    ["MISLEADING_INFORMATION", "Misleading information"],
    ["HARASSMENT", "Harassment or abusive behaviour"],
    ["FAKE_PROFILE", "Fake or suspicious profile"],
    ["OTHER", "Other"]
  ];

  const isListing = target.target === "LISTING";

  return (
    <div
      className="modal-backdrop"
      onMouseDown={e =>
        e.target === e.currentTarget && onClose()
      }
    >
      <div className="modal report-modal">
        <div className="modal-head">
          <div>
            <div className="eyebrow muted">HELP KEEP CAMPUS SAFE</div>
            <h2>Report <i>{isListing ? "listing." : "user."}</i></h2>
          </div>

          <button
            type="button"
            className="icon-button"
            onClick={onClose}
          >
            <X />
          </button>
        </div>

        <form
          className="form-grid"
          onSubmit={e => {
            e.preventDefault();
            onSubmit({
              target: target.target,
              reason,
              description,
              itemId: target.itemId,
              reportedUserId: target.reportedUserId
            });
          }}
        >
          <p className="report-intro full">
            Tell us why you're reporting this {isListing ? "listing" : "user"}.
            Reports are reviewed to help maintain a safe campus community.
          </p>

          <label className="field full">
            Reason for reporting
            <select
              required
              value={reason}
              onChange={e => setReason(e.target.value)}
            >
              <option value="">Select a reason</option>
              {reasons.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="field full">
            Additional details (optional)
            <textarea
              rows="4"
              maxLength="500"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Tell us a little more about the issue..."
            />
            <small>{description.length}/500 characters</small>
          </label>

          <div className="modal-actions full">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={busy || !reason}
            >
              <Flag size={15} />
              {busy ? "Submitting..." : "Submit report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}



function DetailModal({
  item,
  onClose,
  onRequest,
  busy,
  own,
  currentUserId,
  onSellerClick,
  onReportListing
}) {
  const [dueDate, setDueDate] = useState("");
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const today = new Date();
  const minDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  return (
    <div
      className="modal-backdrop"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div className="modal seller-profile-modal">
        <div className="modal-head">
          <div className="eyebrow muted">ITEM DETAILS</div>
          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </div>


      <div className={`detail-visual item-visual ${item.tone}`}>
        {item.imageUrls?.length > 0 ? (
          <>
            <img
              className="item-photo"
              src={`${API}${item.imageUrls[activeImageIndex]}`}
              alt={`${item.title} - Photo ${activeImageIndex + 1}`}
            />

            {item.imageUrls.length > 1 && (
              <>
                <button
                  type="button"
                  className="gallery-arrow gallery-prev"
                  onClick={() =>
                    setActiveImageIndex(prev =>
                      prev === 0 ? item.imageUrls.length - 1 : prev - 1
                    )
                  }
                >
                  ‹
                </button>

                <button
                  type="button"
                  className="gallery-arrow gallery-next"
                  onClick={() =>
                    setActiveImageIndex(prev =>
                      prev === item.imageUrls.length - 1 ? 0 : prev + 1
                    )
                  }
                >
                  ›
                </button>

                <span className="gallery-counter">
                  {activeImageIndex + 1} / {item.imageUrls.length}
                </span>
              </>
            )}
          </>
        ) : (
          <span>{emojiFor(item)}</span>
        )}

        <span className={`mode-tag mode-${item.mode.toLowerCase()}`}>
          {item.mode}
        </span>
      </div>


        <div className="detail-content">
          <div className="item-category">
            {item.category} · {item.condition}
          </div>

          <h2>{item.title}</h2>
          <div className="detail-price">{money(item.price)}</div>

          <div className="detail-availability">
            <span className={`status status-${String(item.status).toLowerCase()}`}>
              {item.status || "Available"}
            </span>
          </div>

          <p>{item.description || "No additional description provided."}</p>


          <div className="detail-owner">
            <button
              type="button"
              className="seller-profile-trigger"
              onClick={() => onSellerClick(item.ownerId)}
              disabled={!item.ownerId}
            >
              <span className="avatar">{item.initials}</span>
              <div>
                <strong>{item.owner}</strong>
                <small><MapPin size={12} /> {item.location}</small>
              </div>
            </button>

            <span className="posted">{item.posted}</span>
          </div>

          {!own && (
            <button
              type="button"
              className="report-button"
              onClick={() => onReportListing(item.id)}
            >
              <Flag size={14} />
              Report listing
            </button>
          )}

          {!own && item.ownerPhone && (
            <div className="seller-contact">
              <div>
                <strong>Contact seller</strong>
                <p>{item.ownerPhone}</p>
              </div>

              <div className="seller-contact-actions">
                <a href={`tel:${item.ownerPhone}`} className="secondary-button">
                  <Phone size={16} />
                  Call
                </a>

                <a
                  href={`https://wa.me/${item.ownerPhone.replace(/\D/g, "").length === 10 ? "91" : ""}${item.ownerPhone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="primary-button"
                >
                  <MessageCircle size={16} />
                  WhatsApp
                </a>
              </div>
            </div>
          )}


          {!own && item.mode === "Borrow" && (
            <label className="field">
              <span>Proposed return date</span>
              <input
                type="date"
                min={minDate}
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                required
              />
              <small>Please choose when you expect to return this item.</small>
            </label>
          )}


          <div className="info-banner">
            <Handshake size={18} />
            <div>
              <strong>Good things start with sharing!</strong>
              <p>
                Send your request and connect directly with another
                student on campus.
              </p>
            </div>
          </div>


          <div className="modal-actions">
            <button className="secondary-button" onClick={onClose}>
              Close
            </button>

            {!own && (
              <button
                className="primary-button"
                disabled={busy || (item.mode === "Borrow" && !dueDate)}
                onClick={() => onRequest(item, dueDate)}
              >
                <ArrowUpRight size={16} />
                {busy ? "Sending…" : `Send ${item.mode.toLowerCase()} request`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}



function ProfileModal({ user, mode, onClose, onSave, onPasswordChange, onDeleteAccount }) {
  const [name, setName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [department, setDepartment] = useState(user.department || "");
  const [branch, setBranch] = useState(user.branch || "");
  const [showPhone, setShowPhone] = useState(Boolean(user.showPhone));
  const [studyYear, setStudyYear] = useState(user.studyYear || "");
  const [bio, setBio] = useState(user.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || "");
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(user.avatarUrl || "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  const isPassword = mode === "password";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isPassword && newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    if (isPassword && newPassword.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setSaving(true);

    try {
      if (isPassword) {
        await onPasswordChange(currentPassword, newPassword);
      } else {

      const formData = new FormData();

      formData.append("name", name.trim());
      formData.append("phone", phone.trim());
      formData.append("department", department.trim());
      formData.append("branch", branch.trim());
      formData.append("showPhone", String(showPhone));
      formData.append("studyYear", studyYear || "");
      formData.append("bio", bio.trim());

      if (avatarFile) {
        formData.append("avatar", avatarFile);
      }

      await onSave(formData);

      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal profile-modal">
        <div className="modal-head">
          <div>
            <div className="eyebrow muted">YOUR ACCOUNT</div>
            <h2>
              {isPassword
                ? <>Change <i>password.</i></>
                : <>Your <i>profile.</i></>}
            </h2>
          </div>

          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </div>

        {!isPassword && (
          <div className="profile-summary">

        <div className="avatar profile-large">
          {avatarPreview ? (
            <img
              src={
                avatarPreview.startsWith("blob:") ||
                avatarPreview.startsWith("http")
                  ? avatarPreview
                  : `${API}${avatarPreview}`
              }
              alt="Profile preview"
            />
          ) : (
            name.trim().charAt(0).toUpperCase()
          )}
        </div>

            <div>
              <strong>{name || user.name}</strong>
              <small>ReUse Campus member</small>
            </div>
          </div>
        )}

        <form className="form-grid" onSubmit={handleSubmit}>
          {!isPassword ? (
            <>
              <label className="field full">
                Full name
                <input
                  required
                  minLength={2}
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              <label className="field full">
                Registered email
                <input
                  type="email"
                  value={user.email}
                  readOnly
                  disabled
                />
                <small className="upload-hint">
                  Your registered email cannot be changed here.
                </small>
              </label>

              <label className="field">
                Phone number
                <input
                  type="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Your phone number"
                />
              </label>

              <label className="field full" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 10 }}>
                <input
                  type="checkbox"
                  checked={showPhone}
                  onChange={(e) => setShowPhone(e.target.checked)}
                  style={{ width: 16 }}
                />
                <span>Allow other students to see my phone number</span>
              </label>

              <label className="field">
                Department
                <input
                  maxLength={80}
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Engineering"
                />
              </label>

              <label className="field">
                Branch / Specialisation
                <input
                  maxLength={100}
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="e.g. CSE - AI & Future Technologies"
                />
              </label>

              <label className="field">
                Study year
                <select
                  value={studyYear}
                  onChange={(e) => setStudyYear(e.target.value)}
                >
                  <option value="">Select year</option>
                  <option value="1">1st Year</option>
                  <option value="2">2nd Year</option>
                  <option value="3">3rd Year</option>
                  <option value="4">4th Year</option>
                </select>
              </label>



              <div className="field full">
                Profile picture

                <div className="avatar-upload-area">
                  <div className="avatar profile-large">
                    {avatarPreview ? (
                      <img
                        src={
                          avatarPreview.startsWith("blob:") ||
                          avatarPreview.startsWith("http")
                            ? avatarPreview
                            : `${API}${avatarPreview}`
                        }
                        alt="Profile preview"
                      />
                    ) : (
                      name.trim().charAt(0).toUpperCase()
                    )}
                  </div>

                  <div className="avatar-upload-controls">
                    <label className="avatar-upload-button">
                      {avatarPreview ? "Change photo" : "Choose photo"}

                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        hidden
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;

                          if (file.size > 4 * 1024 * 1024) {
                            setError("Profile picture must be smaller than 4 MB.");
                            e.target.value = "";
                            return;
                          }

                          setError("");
                          setAvatarFile(file);
                          setAvatarPreview(URL.createObjectURL(file));
                        }}
                      />
                    </label>

                    <small className="upload-hint">
                      JPG, PNG, WEBP or GIF · Maximum 4 MB
                    </small>
                  </div>
                </div>
              </div>



              <label className="field full">
                About me
                <textarea
                  rows={3}
                  maxLength={300}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell other students a little about yourself..."
                />
                <small className="upload-hint">
                  Maximum 300 characters.
                </small>
              </label>
            </>
          ) : (
            <>
              <label className="field full">
                Current password
                <input
                  required
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                />
              </label>

              <label className="field full">
                New password
                <input
                  required
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
              </label>

              <label className="field full">
                Confirm new password
                <input
                  required
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </label>
            </>
          )}

          {error && (
            <div className="auth-error full">{error}</div>
          )}

          <div className="modal-actions full">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : isPassword
                  ? "Update password"
                  : "Save changes"}
            </button>
          </div>

          {!isPassword && (
            <section className="field full" style={{
              marginTop: 22,
              padding: 14,
              border: "1px solid #F2CACA",
              borderRadius: 10,
              background: "rgba(180,35,24,0.04)",
            }}>
              <strong style={{ color: "#B42318" }}>Delete your account</strong>
              <p className="upload-hint" style={{ margin: "7px 0 12px" }}>
                This permanently deletes your account and associated marketplace data. This action cannot be undone.
              </p>
              <label className="field">
                Confirm your current password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter your password to continue"
                />
              </label>
              <button
                type="button"
                className="secondary-button"
                disabled={deleting || !deletePassword}
                style={{ marginTop: 10, color: "#B42318", borderColor: "#E7A7A7" }}
                onClick={async () => {
                  if (!window.confirm("Permanently delete your ReUse Campus account? This cannot be undone.")) return;
                  setError("");
                  setDeleting(true);
                  try {
                    await onDeleteAccount(deletePassword);
                  } catch (err) {
                    setError(err.message || "Could not delete your account.");
                  } finally {
                    setDeleting(false);
                  }
                }}
              >
                {deleting ? "Deleting account..." : "Permanently delete my account"}
              </button>
            </section>
          )}
        </form>
      </div>
    </div>
  );
}

function PlatformSettings({
  settings,
  loading,
  saving,
  error,
  onSave
}) {
  const [form, setForm] = useState({
    platformName: "",
    platformDescription: "",
    contactEmail: "",
    allowNewListings: true,
    allowNewRequests: true,
    allowRegistration: true
  });

  useEffect(() => {
    if (settings) {
      setForm({
        platformName: settings.platformName ?? "",
        platformDescription: settings.platformDescription ?? "",
        contactEmail: settings.contactEmail ?? "",
        allowNewListings: settings.allowNewListings ?? true,
        allowNewRequests: settings.allowNewRequests ?? true,
        allowRegistration: settings.allowRegistration ?? true
      });
    }
  }, [settings]);

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSave(form);
  }

  if (loading) {
    return (
      <div className="admin-settings-loading">
        Loading platform settings...
      </div>
    );
  }

  return (
    <div className="platform-settings-page">
      <div className="platform-settings-header">
        <div>
          <p className="platform-settings-eyebrow">ADMINISTRATION</p>
          <h1>Platform Settings</h1>
          <p>
            Manage your marketplace identity and control platform-wide
            features.
          </p>
        </div>
      </div>

      {error && (
        <div className="platform-settings-error">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <section className="platform-settings-card">
          <div className="platform-settings-card-heading">
            <h2>General Information</h2>
            <p>Configure the basic identity of your marketplace.</p>
          </div>

          <div className="platform-settings-field">
            <label htmlFor="platformName">Platform Name</label>
            <input
              id="platformName"
              type="text"
              value={form.platformName}
              onChange={(e) =>
                updateField("platformName", e.target.value)
              }
              required
            />
          </div>

          <div className="platform-settings-field">
            <label htmlFor="platformDescription">
              Platform Description
            </label>
            <textarea
              id="platformDescription"
              rows="3"
              value={form.platformDescription}
              onChange={(e) =>
                updateField("platformDescription", e.target.value)
              }
            />
          </div>

          <div className="platform-settings-field">
            <label htmlFor="contactEmail">Contact Email</label>
            <input
              id="contactEmail"
              type="email"
              value={form.contactEmail}
              onChange={(e) =>
                updateField("contactEmail", e.target.value)
              }
              placeholder="support@example.com"
            />
          </div>
        </section>

        <section className="platform-settings-card">
          <div className="platform-settings-card-heading">
            <h2>Marketplace Controls</h2>
            <p>Enable or disable important marketplace activities.</p>
          </div>

          <label className="platform-settings-toggle">
            <div>
              <strong>Allow New Listings</strong>
              <p>Allow students to publish new marketplace listings.</p>
            </div>
            <input
              type="checkbox"
              checked={form.allowNewListings}
              onChange={(e) =>
                updateField("allowNewListings", e.target.checked)
              }
            />
          </label>

          <label className="platform-settings-toggle">
            <div>
              <strong>Allow New Requests</strong>
              <p>Allow students to send requests for listed items.</p>
            </div>
            <input
              type="checkbox"
              checked={form.allowNewRequests}
              onChange={(e) =>
                updateField("allowNewRequests", e.target.checked)
              }
            />
          </label>

          <label className="platform-settings-toggle">
            <div>
              <strong>Allow Registration</strong>
              <p>Allow new users to register on ReUse Campus.</p>
            </div>
            <input
              type="checkbox"
              checked={form.allowRegistration}
              onChange={(e) =>
                updateField("allowRegistration", e.target.checked)
              }
            />
          </label>
        </section>

        <div className="platform-settings-actions">
          <button type="submit" disabled={saving}>
            {saving ? "Saving Changes..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}



createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);

