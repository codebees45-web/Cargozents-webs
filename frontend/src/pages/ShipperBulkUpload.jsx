import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import api from '../services/api';

const ShipperBulkUpload = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
    setError('');
    setSuccess('');
    setResults(null);
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a CSV file first.');
      return;
    }

    setLoading(true);
    setError('');

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target.result;
      try {
        // Very basic CSV parser for demonstration
        const lines = text.split('\n').filter(line => line.trim());
        const headers = lines[0].split(',').map(h => h.trim());
        
        const shipments = lines.slice(1).map(line => {
          const values = line.split(',').map(v => v.trim());
          const obj = {};
          headers.forEach((h, i) => {
            obj[h] = values[i];
          });
          
          return {
            goodsType: obj.goodsType,
            weight: Number(obj.weight),
            vehicleRequired: obj.vehicleRequired,
            scheduledDate: obj.scheduledDate,
            pickup: {
              address: obj.pickupAddress || 'Unknown',
              city: obj.pickupCity,
              state: obj.pickupState,
              pincode: obj.pickupPincode,
              location: { type: 'Point', coordinates: [Number(obj.pickupLng || 0), Number(obj.pickupLat || 0)] }
            },
            drop: {
              address: obj.dropAddress || 'Unknown',
              city: obj.dropCity,
              state: obj.dropState,
              pincode: obj.dropPincode,
              location: { type: 'Point', coordinates: [Number(obj.dropLng || 0), Number(obj.dropLat || 0)] }
            }
          };
        });

        const { data } = await api.post('/shipments/bulk', { shipments });
        
        if (data.errors && data.errors.length > 0) {
          setError(`Processed with ${data.errors.length} errors.`);
        } else {
          setSuccess(`Successfully created ${data.created.length} shipments.`);
        }
        setResults(data);
      } catch (err) {
        console.error(err);
        setError(err.response?.data?.message || 'Failed to process CSV file. Ensure format is correct.');
      } finally {
        setLoading(false);
      }
    };
    
    reader.readAsText(file);
  };

  return (
    <DashboardLayout title={t('dashboard:auto.bulkupload', "Bulk Upload")} subtitle={t('dashboard:auto.uploadacsvfilet', "Upload a CSV file to post multiple shipments at once.")}>
      <div className="max-w-2xl rounded-2xl border border-primary/10 bg-white p-6 shadow-sm">
        
        <div className="mb-6 rounded-lg bg-secondary/10 p-4 border border-primary/5">
          <h3 className="font-bold text-primary mb-2">CSV Format Required Headers:</h3>
          <p className="text-xs text-[#5B7A70] font-mono">
            goodsType, weight, vehicleRequired, scheduledDate, pickupCity, pickupState, pickupPincode, pickupLng, pickupLat, dropCity, dropState, dropPincode, dropLng, dropLat
          </p>
        </div>

        {error && <div className="mb-4 rounded-lg bg-danger/10 p-3 text-sm text-danger border border-danger/20">{error}</div>}
        {success && <div className="mb-4 rounded-lg bg-success/10 p-3 text-sm text-success border border-success/20">{success}</div>}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <input 
            type="file" 
            accept=".csv"
            onChange={handleFileChange}
            className="block w-full text-sm text-[#5B7A70]
              file:mr-4 file:py-2 file:px-4
              file:rounded-full file:border-0
              file:text-sm file:font-semibold
              file:bg-primary/10 file:text-primary
              hover:file:bg-primary/20"
          />
          <button
            onClick={handleUpload}
            disabled={!file || loading}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 rounded-lg bg-primary px-6 py-2.5 text-sm font-bold text-white transition hover:bg-primary/90 disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? 'Processing...' : 'Upload & Process'}
          </button>
        </div>

        {results && (
          <div className="mt-8 border-t border-primary/10 pt-6">
            <h4 className="font-bold text-primary mb-4">{t('dashboard:auto.results', "Results")}</h4>
            <div className="flex gap-4 mb-4">
              <div className="bg-success/10 text-success px-4 py-2 rounded-lg font-bold">
                {results.created?.length || 0} Created
              </div>
              <div className="bg-danger/10 text-danger px-4 py-2 rounded-lg font-bold">
                {results.errors?.length || 0} Failed
              </div>
            </div>

            {results.errors?.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-4 max-h-60 overflow-y-auto border border-gray-200">
                <p className="text-xs font-bold text-gray-500 mb-2 uppercase">{t('dashboard:auto.errorlog', "Error Log")}</p>
                <ul className="text-sm space-y-1 text-danger">
                  {results.errors.map((e, idx) => (
                    <li key={idx}>Row {e.row}: {e.error}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ShipperBulkUpload;
