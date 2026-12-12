import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';

const BrandLogo = ({ showText = true, size = 'sm', to = '/', onClick, className = '' }) => {
  const badgeSizes =
    size === 'md'
      ? 'h-9 w-9 rounded-xl'
      : 'h-7 w-7 rounded-lg';
  const iconSizes = size === 'md' ? 'h-5 w-5' : 'h-4 w-4';
  const textSizes = size === 'md' ? 'text-xl' : 'text-[15px]';

  return (
    <Link
      to={to}
      onClick={onClick}
      title="StudyGenie"
      aria-label="StudyGenie home"
      className={`inline-flex min-w-0 items-center gap-2 rounded-lg transition-opacity hover:opacity-85 ${className}`}
    >
      <div
        className={`${badgeSizes} flex flex-shrink-0 items-center justify-center bg-gradient-to-br from-indigo-600 to-purple-600 shadow-xs`}
      >
        <svg
          className={`${iconSizes} text-white`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
          />
        </svg>
      </div>
      {showText && (
        <span className={`truncate font-semibold tracking-tight text-gray-900 ${textSizes}`}>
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
