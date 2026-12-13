import React, { useMemo } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Trophy, Medal, Award, User, Star } from 'lucide-react';
import AnalyticsWidgetCard from './AnalyticsWidgetCard';

const getMedalIcon = (index) => {
  switch (index) {
    case 0:
      return <Trophy className="h-5 w-5 text-yellow-400" />;
    case 1:
      return <Medal className="h-5 w-5 text-gray-300" />;
    case 2:
      return <Award className="h-5 w-5 text-amber-600" />;
    default:
      return <span className="text-[#5B7A70] font-bold text-sm w-5 text-center">{index + 1}</span>;
  }
};

const DriverLeaderboard = ({ drivers }) => {
  const { isDark } = useTheme();

  // Sort drivers by completed trips, then by rating
  const sortedDrivers = useMemo(() => {
    if (!drivers || drivers.length === 0) return [];
    
    return [...drivers].sort((a, b) => {
      const tripsA = a.driverProfile?.completedTrips || 0;
      const tripsB = b.driverProfile?.completedTrips || 0;
      if (tripsB !== tripsA) {
        return tripsB - tripsA; // Descending trips
      }
      
      const ratingA = a.driverProfile?.rating || 0;
      const ratingB = b.driverProfile?.rating || 0;
      return ratingB - ratingA; // Descending rating
    });
  }, [drivers]);

  return (
    <AnalyticsWidgetCard
      title="Driver Leaderboard"
      subtitle="Top performers by completed trips"
      icon={Trophy}
      className="h-[350px] overflow-hidden flex flex-col"
    >
      {sortedDrivers.length === 0 ? (
        <div className="flex h-full items-center justify-center">
          <p className="text-sm text-[#5B7A70]">No drivers found</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pr-2 -mr-2 space-y-3 pb-4">
          {sortedDrivers.map((driver, index) => {
            const trips = driver.driverProfile?.completedTrips || 0;
            const rating = driver.driverProfile?.rating || 0;
            const isTop3 = index < 3;
            
            return (
              <div 
                key={driver._id} 
                className={`flex items-center justify-between rounded-xl p-3 transition-all ${
                  isDark 
                    ? (isTop3 && index === 0 ? 'bg-yellow-400/10 border border-yellow-400/20' : 'bg-secondary/20 hover:bg-secondary/40') 
                    : (isTop3 && index === 0 ? 'bg-yellow-50 border border-yellow-200' : 'bg-gray-50 hover:bg-gray-100')
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center">
                    {getMedalIcon(index)}
                  </div>
                  
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${isDark ? 'bg-[#0A110E]' : 'bg-white'} border border-primary/10 shadow-sm overflow-hidden`}>
                    {driver.profileImage ? (
                      <img src={driver.profileImage} alt={driver.name} className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-5 w-5 text-primary/50" />
                    )}
                  </div>
                  
                  <div className="min-w-0 flex-1">
                    <p className={`font-semibold text-sm truncate ${isTop3 && index === 0 ? 'text-yellow-600 dark:text-yellow-400' : 'text-primary'}`}>
                      {driver.name}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="flex items-center text-[10px] text-accent font-bold">
                        <Star className="h-3 w-3 mr-0.5 fill-accent" />
                        {rating.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="text-right">
                  <p className="font-display text-lg font-bold text-primary">{trips}</p>
                  <p className="font-mono-ls text-[9px] uppercase tracking-wide text-[#5B7A70]">Trips</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AnalyticsWidgetCard>
  );
};

export default DriverLeaderboard;
