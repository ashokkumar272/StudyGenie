import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';

const BrandLogo = ({
  showText = true,
  size = 'sm',
  to = '/',
  onClick,
  className = '',
}) => {
  const badgeSizes =
    size === 'md'
      ? 'h-8 w-8 rounded-[9px]'
      : 'h-7 w-7 rounded-lg';
  const iconSizes = size === 'md' ? 'h-[18px] w-[18px]' : 'h-4 w-4';
  const textSizes = size === 'md' ? 'text-[17px]' : 'text-[15px]';

  return (
    <Link
      to={to}
      onClick={onClick}
      title="StudyGenie"
      aria-label="StudyGenie home"
      className={`inline-flex min-w-0 items-center gap-2.5 rounded-lg transition-opacity hover:opacity-85 ${className}`}
    >
      <div
        className={`${badgeSizes} relative flex flex-shrink-0 items-center justify-center bg-[#18181b] shadow-xs ring-1 ring-inset ring-white/12`}
      >
        <svg
          className={`${iconSizes} text-[#faf9f6]`}
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.85"
            d="M12 6.5v12.5m0-12.5C10.8 5.65 9.2 5.2 7.5 5.2c-1.45 0-2.85.38-3.9 1.05v12.2c1.05-.67 2.45-1.05 3.9-1.05 1.7 0 3.3.45 4.5 1.6m0-12.5c1.2-.85 2.8-1.3 4.5-1.3 1.45 0 2.85.38 3.9 1.05v12.2c-1.05-.67-2.45-1.05-3.9-1.05-1.7 0-3.3.45-4.5 1.6"
          />
          <circle cx="17.5" cy="9.2" r="1.6" fill="#818cf8" />
        </svg>
      </div>
      {showText && (
        <span
          className={`truncate font-semibold tracking-[-0.02em] text-[#141413] ${textSizes}`}
        >
          StudyGenie
        </span>
      )}
    </Link>
  );
};

BrandLogo.propTypes = {
  showText: PropTypes.bool,
  size: PropTypes.oneOf(['sm', 'md']),
  to: PropTypes.string,
  onClick: PropTypes.func,
  className: PropTypes.string,
};

export default BrandLogo;
