import React, { useState, useEffect, useRef } from "react";
import { ChevronLeft, MapPin, Loader2, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAddAddress } from "./AddAddress.hooks";
import { useMaps } from "@/hooks/useMaps";
import BaseModal from "@/components/base/BaseModal";
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet marker icon issues
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const AddAddress = () => {
  const navigate = useNavigate();
  const {
    loading,
    error,
    isEdit,
    formData,
    handleInputChange,
    handleQuickNote,
    handleAddressTypeSelect,
    handleAddAddress,
  } = useAddAddress();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState({
    lat: -6.2088,  // Default ke Jakarta
    lng: 106.8456,
    address: ""
  });
  const [mapLoading, setMapLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const { getAddressFromCoords, getCoordsFromAddress } = useMaps();

  // Initialize map when modal opens
  useEffect(() => {
    if (isMapModalOpen && !mapRef.current) {
      // Initialize the map
      mapRef.current = L.map('map').setView([selectedLocation.lat, selectedLocation.lng], 15);
      
      // Add OpenStreetMap tiles
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(mapRef.current);

      // Add marker
      markerRef.current = L.marker([selectedLocation.lat, selectedLocation.lng], {
        draggable: true
      }).addTo(mapRef.current);

      // Handle marker drag
      markerRef.current.on('dragend', () => {
        const position = markerRef.current.getLatLng();
        mapRef.current.panTo(position);
      });
    }

    // Cleanup
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, [isMapModalOpen, selectedLocation]);

  // Effect untuk mendapatkan koordinat dari alamat yang diinput manual
  useEffect(() => {
    const getCoords = async () => {
      if (formData.location && !isMapModalOpen) {
        const result = await getCoordsFromAddress(formData.location);
        if (result.success) {
          setSelectedLocation(prev => ({
            ...prev,
            lat: result.coordinates.lat,
            lng: result.coordinates.lng
          }));
        }
      }
    };
    getCoords();
  }, [formData.location, isMapModalOpen, getCoordsFromAddress]);

  const handleSearch = async () => {
    if (!searchQuery) return;
    
    setMapLoading(true);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
      const data = await response.json();
      
      if (data && data.length > 0) {
        const { lat, lon } = data[0];
        mapRef.current.setView([lat, lon], 16);
        markerRef.current.setLatLng([lat, lon]);
      }
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setMapLoading(false);
    }
  };

  const handleSelectLocation = async () => {
    if (!markerRef.current) return;
    
    setMapLoading(true);
    const position = markerRef.current.getLatLng();
    const result = await getAddressFromCoords(position.lat, position.lng);
    
    if (result.success) {
      setSelectedLocation({
        lat: position.lat,
        lng: position.lng,
        address: result.address
      });
      handleInputChange("location", result.address);
    }
    setMapLoading(false);
    setIsMapModalOpen(false);
  };

  const isFormDirty = Object.values(formData).some(
    (value) => value !== "" && value !== null
  );

  const handleBackClick = () => {
    if (isFormDirty) {
      setIsModalOpen(true);
    } else {
      window.history.back();
    }
  };

  const handleConfirmExit = () => {
    setIsModalOpen(false);
    window.history.back();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await handleAddAddress({
      full_address: formData.location,
      recipient_name: formData.recipientName,
      phone: formData.recipientPhone,
      email: formData.recipientEmail,
      notes: formData.courierNote,
      address_label: formData.addressType,
    });
    if (res) {
      navigate("/profile/address");
    }
  };

  const quickNotes = [
    "WA setelah tiba",
    "Titip pos satpam",
    "Telp, jika sampai",
  ];

  const addressTypes = ["Rumah", "Apartment", "Kantor", "Kos"];

  return (
    <div className="min-h-screen bg-white mb-8">
      {/* Modal Konfirmasi Keluar */}
      <BaseModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={handleConfirmExit}
        title="Buang Perubahan?"
        description="Semua data yang sudah terisi akan dihapus"
        confirmText="Keluar"
        cancelText="Batal"
        confirmColor="bg-red-500 hover:bg-red-600"
        cancelColor="border-green-600 text-green-600 hover:bg-green-50"
      />

      {/* Modal Maps Overlay */}
      {isMapModalOpen && (
        <div className="fixed inset-0 z-50 backdrop-blur-sm bg-white/30 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-4xl rounded-lg shadow-xl overflow-hidden">
            <div className="p-4 border-b flex justify-between items-center">
              <h3 className="text-lg font-semibold">Pilih Lokasi di Peta</h3>
              <button 
                onClick={() => setIsMapModalOpen(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <span className="text-2xl">&times;</span>
              </button>
            </div>
            
            <div className="relative" style={{ height: "70vh" }}>
              <div id="map" style={{ width: "100%", height: "100%" }}></div>
              
              <div className="absolute top-4 left-4 bg-white p-4 rounded-lg shadow-md max-w-sm z-[1000]">
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="Cari lokasi..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 pr-10"
                  />
                  <button
                    onClick={handleSearch}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <Search className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {mapLoading && (
                <div className="absolute inset-0 backdrop-blur-sm bg-white/40 flex items-center justify-center z-[1000]">
                  <div className="bg-white/90 p-4 rounded-lg flex items-center space-x-2">
                    <Loader2 className="w-6 h-6 animate-spin text-green-600" />
                    <span>Mencari alamat...</span>
                  </div>
                </div>
              )}
              
              <div className="absolute bottom-4 right-4 space-y-2 z-[1000]">
                <button 
                  onClick={handleSelectLocation}
                  disabled={mapLoading}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg shadow hover:bg-green-700 transition-colors disabled:bg-gray-400"
                >
                  {mapLoading ? (
                    <span className="flex items-center space-x-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memproses...</span>
                    </span>
                  ) : (
                    "Pilih Lokasi Ini"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header with Back Button */}
      <div className="top-0 h-0 bg-white z-10 pl-4">
        <button
          onClick={handleBackClick}
          className="relative top-10 left-12 cursor-pointer items-center w-14 h-14 text-lg text-green-600 border border-green rounded-full border-green-400 hover:scale-110 transition-transform"
        >
          <ChevronLeft className="w-10 h-10 ml-1" />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="max-w-5xl mx-auto p-6 space-y-6 mt-6">
          <div>
            <h1 className="text-2xl font-bold mb-6">
              {isEdit ? "Edit Alamat" : "Tambah Alamat Baru"}
            </h1>
          </div>

          {/* Map Section */}
          <div>
            <h3 className="text-md font-semibold text-gray-900 mb-3">
              <span className="text-red-500">*</span>Titik Lokasi
            </h3>

            <div className="p-3 h-full border border-gray-400 rounded-sm">
              <div 
                className="h-40 bg-gray-100 border border-gray-300 overflow-hidden cursor-pointer relative"
                onClick={() => setIsMapModalOpen(true)}
              >
                {/* Map preview with pin */}
                <div className="w-full h-full bg-gradient-to-br from-green-100 to-green-200 flex items-center justify-center relative">
                  <div className="relative">
                    <img
                      src="/assets/profile/address/maps.png"
                      className="w-full opacity-80 hover:opacity-100 transition-opacity"
                      alt="Map"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="bg-white/80 px-3 py-2 rounded-lg shadow-md flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-green-600" />
                        <span className="text-sm font-medium text-gray-700">Pilih Lokasi di Peta</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <input
                type="text"
                value={formData.location}
                onChange={(e) => handleInputChange("location", e.target.value)}
                placeholder="Masukkan alamat lengkap titik lokasi"
                className="mt-2 text-sm mb-6 font-small w-full border border-gray-300 rounded-md px-4 py-2 focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />
            </div>
          </div>

          {/* Courier Note */}
          <div>
            <label className="block text-sm font-medium  mb-2">
              Catatan Untuk Kurir (Opsional)
            </label>
            <textarea
              value={formData.courierNote}
              onChange={(e) => handleInputChange("courierNote", e.target.value)}
              placeholder="Contoh: Pastikan Lokasi/Lobby/Unit Apartment, Titip pos satpam, Telp jika sampai."
              className="w-full p-3 h-12 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
              rows={3}
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {quickNotes.map((note, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleQuickNote(note)}
                  className="px-4 py-2 border border-green-500 rounded-md text-sm text-green-600 font-semibold transition-colors"
                >
                  {note}
                </button>
              ))}
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                <span className="text-red-500">*</span>Nama Penerima
              </label>
              <input
                type="text"
                value={formData.recipientName}
                onChange={(e) =>
                  handleInputChange("recipientName", e.target.value)
                }
                placeholder="Masukkan nama penerima"
                className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                <span className="text-red-500">*</span>No. Telp Penerima
              </label>
              <input
                type="tel"
                value={formData.recipientPhone}
                onChange={(e) =>
                  handleInputChange("recipientPhone", e.target.value)
                }
                placeholder="Masukkan nomor telepon penerima yang dapat dihubungi"
                className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                <span className="text-red-500">*</span>E-Mail Penerima
              </label>
              <input
                type="email"
                value={formData.recipientEmail}
                onChange={(e) =>
                  handleInputChange("recipientEmail", e.target.value)
                }
                placeholder="Masukkan email penerima"
                className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm"
              />
            </div>
          </div>

          {/* Address Type */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Simpan Alamat Sebagai (Opsional)
            </label>
            <input
              type="text"
              value={formData.addressType}
              onChange={(e) => handleInputChange("addressType", e.target.value)}
              placeholder="Contoh: Rumah/Toko/Apartment"
              className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 mb-3 text-sm text-gray-600"
            />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 max-w-[75%]">
              {addressTypes.map((type, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleAddressTypeSelect(type)}
                  className={`px-4 py-2 border border-green-500 text-gray-700 rounded-md text-sm text-green-600 font-semibold transition-colors cursor-pointer ${
                    formData.addressType === type
                      ? "bg-green-600 text-white"
                      : "text-gray-700 hover:bg-green-50"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* Error Message */}
          {error && <div className="text-red-600 text-sm mb-2">{error}</div>}

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-6 rounded-md text-md transition-colors mt-4 cursor-pointer"
            disabled={loading}
          >
            {loading
              ? "Menyimpan..."
              : isEdit
              ? "Simpan Perubahan"
              : "Lanjutkan"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddAddress;
