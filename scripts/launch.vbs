' Rift Advisor launcher: starts the local server hidden (if needed) and opens the app in its own window.
Option Explicit
Dim sh, fso, appDir, url, http, i, up, edge, candidates, c
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
appDir = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
url = "http://localhost:5177"

Function ServerUp()
  On Error Resume Next
  Dim req
  Set req = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  req.setTimeouts 800, 800, 800, 800
  req.Open "GET", url & "/api/status", False
  req.Send
  ServerUp = (Err.Number = 0 And req.Status = 200)
  Err.Clear
End Function

If Not ServerUp() Then
  If Not fso.FolderExists(appDir & "\data") Then fso.CreateFolder(appDir & "\data")
  sh.CurrentDirectory = appDir
  ' --idle-exit: the server stops by itself 20 minutes after the app window is closed
  ' heap flags keep memory around 100 MB (all data is cached on disk anyway)
  ' node-path.txt is written by the installer (a freshly installed Node.js is not on PATH until you sign out)
  Dim node
  node = "node"
  If fso.FileExists(appDir & "\node-path.txt") Then
    node = Trim(fso.OpenTextFile(appDir & "\node-path.txt").ReadLine())
    If Not fso.FileExists(node) Then node = "node"
  End If
  sh.Run "cmd /c """"" & node & """ --max-old-space-size=128 --max-semi-space-size=4 server.js --idle-exit > data\server.log 2>&1""", 0, False
  up = False
  For i = 1 To 40
    WScript.Sleep 250
    If ServerUp() Then
      up = True
      Exit For
    End If
  Next
  If Not up Then
    MsgBox "Rift Advisor could not start. Is Node.js installed? See data\server.log", vbExclamation, "Rift Advisor"
    WScript.Quit 1
  End If
End If

' Open as an app window (no tabs/address bar) with Edge or Chrome, else the default browser.
candidates = Array( _
  sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe", _
  sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\Microsoft\Edge\Application\msedge.exe", _
  sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe", _
  sh.ExpandEnvironmentStrings("%LocalAppData%") & "\Google\Chrome\Application\chrome.exe")
edge = ""
For Each c In candidates
  If fso.FileExists(c) Then
    edge = c
    Exit For
  End If
Next
If edge <> "" Then
  sh.Run """" & edge & """ --app=" & url & " --window-size=1440,920", 1, False
Else
  sh.Run url, 1, False
End If
