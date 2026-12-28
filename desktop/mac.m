#import <Cocoa/Cocoa.h>
#include <mach-o/dyld.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <libgen.h>
#include <string.h>

static int reviewDownloads(NSString *acknowledgement, BOOL test) {
    [NSApplication sharedApplication];
    NSURL *file = [NSBundle.mainBundle URLForResource:@"Downloads" withExtension:@"txt"];
    NSString *text = file ? [NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:nil] : nil;
    if (!text.length) return 1;

    NSAlert *alert = [NSAlert new];
    alert.messageText = @"What will Verwrity download?";
    alert.informativeText = @"Review the list and tick the box below to continue.";
    NSScrollView *scroll = [NSTextView scrollableTextView];
    scroll.frame = NSMakeRect(0, 0, 480, 245);
    scroll.borderType = NSBezelBorder;
    NSTextView *list = (NSTextView *)scroll.documentView;
    list.editable = NO;
    list.font = [NSFont systemFontOfSize:13];
    list.textContainerInset = NSMakeSize(6, 6);
    list.string = text;
    alert.accessoryView = scroll;
    alert.showsSuppressionButton = YES;
    NSButton *box = alert.suppressionButton;
    box.title = acknowledgement;
    box.state = NSControlStateValueOff;
    NSButton *download = [alert addButtonWithTitle:@"Download and install"];
    [alert addButtonWithTitle:@"Cancel"];
    [download bind:NSEnabledBinding toObject:box withKeyPath:@"state" options:nil];
    if (test) {
        if (download.enabled) return 1;
        box.state = NSControlStateValueOn;
        if (!download.enabled) return 1;
        box.state = NSControlStateValueOff;
        return download.enabled ? 1 : 0;
    }
    [NSApp activate];
    NSModalResponse result = [alert runModal];
    return result == NSAlertFirstButtonReturn && box.state == NSControlStateValueOn ? 0 : 2;
}

int main(int argc, char **argv) {
    if (argc == 3 && (!strcmp(argv[1], "--review") || !strcmp(argv[1], "--test-review"))) {
        @autoreleasepool {
            return reviewDownloads([NSString stringWithUTF8String:argv[2]], !strcmp(argv[1], "--test-review"));
        }
    }
    char executable[PATH_MAX], resolved[PATH_MAX], script[PATH_MAX];
    uint32_t length = sizeof executable;
    if (_NSGetExecutablePath(executable, &length) || !realpath(executable, resolved)) return 1;
    int n = snprintf(script, sizeof script, "%s/../Resources/Verwrity", dirname(resolved));
    if (n <= 0 || n >= (int)sizeof script) return 1;
    execl("/bin/sh", "sh", script, (char *)NULL);
    perror("Verwrity");
    return 1;
}
