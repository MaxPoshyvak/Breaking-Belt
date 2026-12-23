/** A gear made of square pixels. */
export const GearIcon = ({ className = '' }: { className?: string }) => (
    <svg aria-hidden viewBox="0 0 11 11" className={className} fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges">
        <path d="M4 0h3v2h1v-1h2v2h-1v1h2v3h-2v1h1v2h-2v-1h-1v2h-3v-2h-1v1h-2v-2h1v-1h-2v-3h2v-1h-1v-2h2v1h1zM4 4v3h3v-3z" />
    </svg>
);
