import { useState, useCallback } from 'react';

export const useMaps = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Fungsi untuk mendapatkan alamat dari koordinat (Reverse Geocoding) menggunakan Nominatim
  const getAddressFromCoords = useCallback(async (lat, lng) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`
      );
      const data = await response.json();

      if (data && data.display_name) {
        const address = data.display_name;
        return {
          success: true,
          address,
          fullData: data
        };
      } else {
        throw new Error('Tidak dapat menemukan alamat');
      }
    } catch (err) {
      setError('Gagal mendapatkan detail alamat');
      return {
        success: false,
        error: err.message
      };
    } finally {
      setLoading(false);
    }
  }, []);

  // Fungsi untuk mendapatkan koordinat dari alamat (Geocoding) menggunakan Nominatim
  const getCoordsFromAddress = useCallback(async (address) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`
      );
      const data = await response.json();

      if (data && data.length > 0) {
        const { lat, lon } = data[0];
        return {
          success: true,
          coordinates: { lat: parseFloat(lat), lng: parseFloat(lon) },
          fullData: data[0]
        };
      } else {
        throw new Error('Tidak dapat menemukan koordinat');
      }
    } catch (err) {
      setError('Gagal mendapatkan koordinat lokasi');
      return {
        success: false,
        error: err.message
      };
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    getAddressFromCoords,
    getCoordsFromAddress
  };
};