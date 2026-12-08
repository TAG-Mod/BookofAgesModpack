@echo off
rem Book of Ages Reader launcher, from Book of Ages (Civ VII).
rem
rem The game can't write files (a mod's only way out is UI.log), and a web page
rem can't open files on your computer by itself, so this does it for the
rem reader: it copies the history exports (the CHRONICLE-DATA lines) from your
rem latest UI.log into latest-log.js, keeps each game's latest export in the
rem games folder beside this file (one file a game: exporting the same game
rem again replaces its file), then opens the reader, which reads them straight
rem away. Run it after using Export history in the game, before you start
rem Civ VII again: the game starts a new UI.log each time it launches.
rem
rem Everything is kept here, in the mod's reader folder, beside the reader.
rem Games kept by earlier versions (in the Book of Ages folder beside the
rem game's Logs folder) are brought across, and a newer copy there replaces an
rem older one here. A Steam Workshop update replaces the mod's folder, so copy
rem the games folder somewhere safe before updating the mod. It reads nothing
rem else and changes nothing else (the work is done by reader-library.ps1,
rem beside this file).
setlocal
set "MOD=%~dp0"
rem The folder without its last backslash (a backslash before a closing quote
rem would swallow the quote when it's passed to PowerShell).
set "HERE=%MOD:~0,-1%"
set "CIV=%LOCALAPPDATA%\Firaxis Games\Sid Meier's Civilization VII"
set "LOGFILE=%CIV%\Logs\UI.log"
if not exist "%LOGFILE%" set "LOGFILE=%MOD%..\..\..\Logs\UI.log"
echo Book of Ages Reader: reading %LOGFILE%
echo Your games are kept in %HERE%\games
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%MOD%reader-library.ps1" -Log "%LOGFILE%" -Reader "%HERE%" -Earlier "%CIV%\Book of Ages\games|%MOD%..\..\empire-chronicle\reader\games"
set "RC=%errorlevel%"
if "%RC%"=="0" goto open
echo.
if "%RC%"=="3" goto noexport
if "%RC%"=="2" goto nolog
echo Couldn't read UI.log; the reader will open without it.
goto waitkey
:noexport
echo There's no history export in UI.log yet. In the game, open the Book of Ages
echo panel (Ctrl+H), choose Tools, then Export history, and run this again.
echo The game starts a new UI.log each time it launches. Your saved games are
echo still in the reader, under Your games.
goto waitkey
:nolog
echo UI.log wasn't found at %LOGFILE%
:waitkey
echo.
pause
:open
start "" "%MOD%Book of Ages Reader.html"
if not "%RC%"=="0" goto :eof
echo.
echo Done: the reader is open, with your games under Your games.
echo They're saved in %HERE%\games
echo (This window closes by itself.)
timeout /t 20 >nul
