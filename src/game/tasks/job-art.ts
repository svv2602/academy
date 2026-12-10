/**
 * The pictures of the orders of the building (./jobs.ts) and of the tasks of her plot (./plot-jobs.ts): the bank of
 * pictures (src/core/art.ts), above the text on the card of a funny word problem (../taskviews/riddle.ts). Several
 * orders share one picture; a task of her plot has a picture of no number of hers - no count of beds, no guest named
 * (the lead's order of 2026-12-10). An order with no file in public/art/ yet is shown as before: without a picture.
 */
export const JOB_ART: Readonly<Record<string, string>> = {
  job_path: 'job-path', job_path_long: 'job-path',
  job_flowers: 'job-flowers',
  job_boards_left: 'job-boards-left',
  job_rows: 'job-wall', job_rows_extra: 'job-wall', job_short: 'job-wall',
  job_windows: 'job-windows',
  job_fence: 'job-fence',
  job_two: 'job-bench', job_two_extra: 'job-bench',
  job_plot_empty: 'plot-beds', job_plot_plan: 'plot-beds', job_plot_plan_extra: 'plot-beds',
  job_plot_seeds: 'plot-seeds', job_plot_need: 'plot-seeds',
  job_plot_crowd: 'plot-treats', job_plot_each: 'plot-treats',
  job_plot_store: 'plot-store',
};
