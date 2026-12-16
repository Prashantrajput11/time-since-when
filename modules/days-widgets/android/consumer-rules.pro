# WorkManager (which Glance runs on) creates its Room database by reflection. Room 2.6.1's own rule
# keeps the class but not its constructor, so R8 removes it and release builds crash on opening.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
