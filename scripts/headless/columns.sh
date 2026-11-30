# Shrinking the column list must not make a doomed cell assign undefined; run.sh's error grep fails the run on that warning.
go tracks
settle 1
ui pageOptions tracks '{"lines":["artist","album","genre"]}'
settle 1
ui pageOptions tracks '{"lines":["artist"]}'
settle 1
ui pageOptions tracks '{"lines":[]}'
settle 1
shot columns-empty
ui pageOptions tracks '{"lines":["artist","album","genre"]}'
settle 1
shot columns-restored

