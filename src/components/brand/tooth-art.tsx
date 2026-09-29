export function ToothArt() {
  return (
    <svg
      viewBox="0 0 520 540"
      className="tooth-art"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="tooth-body"
          x1="170"
          y1="120"
          x2="390"
          y2="420"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFFFFF" />
          <stop offset=".42" stopColor="#F8FAFF" />
          <stop offset=".76" stopColor="#CDD7EE" />
          <stop offset="1" stopColor="#A3B7DE" />
        </linearGradient>
        <linearGradient
          id="tooth-shine"
          x1="175"
          y1="140"
          x2="240"
          y2="360"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="tooth-shadow">
          <stop stopColor="#2D428F" stopOpacity=".26" />
          <stop offset="1" stopColor="#2D428F" stopOpacity="0" />
        </radialGradient>
        <filter
          id="tooth-drop"
          x="80"
          y="70"
          width="380"
          height="440"
          filterUnits="userSpaceOnUse"
        >
          <feDropShadow
            dx="10"
            dy="23"
            stdDeviation="15"
            floodColor="#334A96"
            floodOpacity=".18"
          />
        </filter>
      </defs>
      <ellipse cx="271" cy="470" rx="156" ry="28" fill="url(#tooth-shadow)" />
      <ellipse
        cx="265"
        cy="281"
        rx="200"
        ry="191"
        stroke="white"
        strokeOpacity=".65"
      />
      <ellipse
        cx="265"
        cy="281"
        rx="226"
        ry="217"
        stroke="#899BCD"
        strokeOpacity=".16"
        strokeDasharray="3 7"
      />
      <g filter="url(#tooth-drop)" transform="rotate(-11 260 280)">
        <path
          d="M264 145C219 113 163 111 143 157c-19 43 4 88 15 130 10 39 13 145 47 152 28 6 31-92 49-112 7-8 13-8 20 0 18 20 21 118 49 112 34-7 37-113 47-152 11-42 34-87 15-130-20-46-76-44-121-12Z"
          fill="url(#tooth-body)"
          stroke="white"
          strokeWidth="2"
        />
        <path
          d="M169 160c-16 34 4 87 14 128 8 30 10 101 22 125-2-82 10-135 0-178-7-30-3-53 13-80-22-9-39-11-49 5Z"
          fill="url(#tooth-shine)"
        />
        <path
          d="M217 133c16 9 30 20 49 23 23 5 35-4 46-6"
          stroke="#BCCAE8"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M218 132c16 8 31 16 49 18"
          stroke="white"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M367 121v32m-16-16h32"
        stroke="#F58220"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M115 300v19m-9-9h18"
        stroke="#24358B"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="402" cy="361" r="8" fill="#F7AB71" />
      <circle cx="130" cy="141" r="5" fill="#869AC9" />
    </svg>
  );
}
