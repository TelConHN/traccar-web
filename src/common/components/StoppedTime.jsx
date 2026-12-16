import { useEffect, useState } from 'react';
import dayjs from 'dayjs';

const format = (milliseconds) => {
  const minutes = Math.floor(milliseconds / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return `${days} d ${hours % 24} h`;
  if (hours) return `${hours} h ${minutes % 60} min`;
  return `${Math.max(1, minutes)} min`;
};

// Cuánto lleva parado: lo que traía la trama (`stoppedTime`, lo calcula el servidor) y, si es la de
// ahora, lo que pasó desde entonces.
const StoppedTime = ({ position, live }) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!live) return undefined;
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, [live]);

  const elapsed = live ? Math.max(0, now - dayjs(position.deviceTime).valueOf()) : 0;
  return format(position.attributes.stoppedTime + (elapsed || 0));
};

export default StoppedTime;
