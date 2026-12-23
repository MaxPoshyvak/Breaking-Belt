/** A cross made of square pixels, like everything else here. It turns red under the mouse and in focus. */
export const CloseButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
    <button
        type="button"
        aria-label={label}
        className="plate flex size-10 cursor-pointer items-center justify-center text-cream hover:plate-red hover:text-white focus-visible:plate-red focus-visible:text-white"
        onClick={onClick}
    >
        <svg aria-hidden viewBox="0 0 7 7" className="size-3.5" fill="currentColor" shapeRendering="crispEdges">
            <path d="M0 0h2v1h1v1h1v-1h1v-1h2v2h-1v1h-1v1h1v1h1v2h-2v-1h-1v-1h-1v1h-1v1h-2v-2h1v-1h1v-1h-1v-1h-1z" />
        </svg>
    </button>
);
